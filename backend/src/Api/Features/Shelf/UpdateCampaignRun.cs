using System.Security.Claims;
using Application.Contracts;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Domain.Services;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

public static class UpdateCampaignRun
{
    public sealed record Request(
        GameStatus? Status = null,
        CompletionTier? CompletionTier = null,
        int? CompletedYear = null,
        string? Platform = null,
        bool ClearCompletedYear = false);

    public sealed record Response(
        Guid UserGameId,
        Guid GameId,
        string Platform,
        GameStatus Status,
        CompletionTier CompletionTier,
        int? CompletedYear,
        int ReplayCount,
        CampaignRunDto Run,
        IReadOnlyList<CampaignRunDto> Runs,
        IReadOnlyList<string> RegisteredPlatforms,
        PlayerProgressionSummary? Progression = null);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPatch("/runs/{runId:guid}", HandleByRunIdPatchAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");

        group.MapPut("/runs/{runId:guid}", HandleByRunIdPutAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");

        group.MapPatch("/shelf/{userGameId:guid}/runs/{runId:guid}", HandleForUserGameAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
    }

    public static Task<Results<Ok<Response>, BadRequest<string>, Conflict<string>, NotFound>> HandleByRunIdPatchAsync(
        Guid runId,
        Request request,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct) =>
        UpdateRunCoreAsync(
            userGameId: null,
            runId,
            request,
            request.ClearCompletedYear,
            user,
            db,
            timeProvider,
            ct);

    public static Task<Results<Ok<Response>, BadRequest<string>, Conflict<string>, NotFound>> HandleByRunIdPutAsync(
        Guid runId,
        Request request,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct) =>
        UpdateRunCoreAsync(
            userGameId: null,
            runId,
            request,
            clearCompletedYear: request.ClearCompletedYear || request.CompletedYear is null,
            user,
            db,
            timeProvider,
            ct);

    public static Task<Results<Ok<Response>, BadRequest<string>, Conflict<string>, NotFound>> HandleForUserGameAsync(
        Guid userGameId,
        Guid runId,
        Request request,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct) =>
        UpdateRunCoreAsync(
            userGameId,
            runId,
            request,
            request.ClearCompletedYear,
            user,
            db,
            timeProvider,
            ct);

    private static async Task<Results<Ok<Response>, BadRequest<string>, Conflict<string>, NotFound>> UpdateRunCoreAsync(
        Guid? userGameId,
        Guid runId,
        Request request,
        bool clearCompletedYear,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var rawUserId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(rawUserId, out var userId))
        {
            throw new UnauthorizedAccessException();
        }

        var userGame = userGameId.HasValue
            ? await db.UserGames
                .Include(ug => ug.Runs)
                .FirstOrDefaultAsync(
                    ug => ug.UserId == userId && (ug.Id == userGameId.Value || ug.GameId == userGameId.Value),
                    ct)
            : await db.UserGames
                .Include(ug => ug.Runs)
                .FirstOrDefaultAsync(
                    ug => ug.UserId == userId && ug.Runs.Any(r => r.Id == runId),
                    ct);

        if (userGame is null || userGame.Runs.All(r => r.Id != runId))
        {
            return TypedResults.NotFound();
        }

        string? canonicalPlatform = null;
        if (request.Platform is not null)
        {
            if (string.IsNullOrWhiteSpace(request.Platform))
            {
                return TypedResults.BadRequest("Plataforma é obrigatória.");
            }

            canonicalPlatform = IgdbPlatformNormalizer.NormalizeOptionalUserPlatform(request.Platform)
                ?? request.Platform.Trim();

            if (userGame.HasOtherRunOnPlatform(runId, canonicalPlatform))
            {
                return TypedResults.Conflict("Você já possui uma run cadastrada nesta plataforma para este jogo.");
            }
        }

        try
        {
            var now = timeProvider.GetUtcNow();
            if (request.Status.HasValue && request.Status.Value != GameStatus.WantToPlay)
            {
                var firstReleaseDate = await db.Games
                    .AsNoTracking()
                    .Where(g => g.Id == userGame.GameId)
                    .Select(g => g.FirstReleaseDate)
                    .FirstOrDefaultAsync(ct);

                Game.EnsureStatusAllowed(firstReleaseDate, request.Status.Value, now);
            }

            var updatedRun = userGame.UpdateRun(
                runId,
                request.Status,
                request.CompletionTier,
                request.CompletedYear,
                now,
                canonicalPlatform,
                clearCompletedYear);

            if (updatedRun is null)
            {
                return TypedResults.NotFound();
            }

            await db.SaveChangesAsync(ct);

            var minutesByRunId = (await db.GameSessions
                .AsNoTracking()
                .Where(s => s.UserId == userId && s.GameId == userGame.GameId && s.CampaignRunId != null)
                .Select(s => new { RunId = s.CampaignRunId!.Value, s.DurationMinutes })
                .ToListAsync(ct))
                .GroupBy(s => s.RunId)
                .ToDictionary(g => g.Key, g => g.Sum(s => s.DurationMinutes));

            var orderedRuns = userGame.Runs
                .OrderBy(r => r.CreatedAtUtc)
                .ThenBy(r => r.Id)
                .Select(r => new CampaignRunDto(
                    r.Id,
                    r.Platform,
                    r.Status,
                    r.CompletionTier,
                    r.CompletedYear,
                    r.IsReplay,
                    r.CreatedAtUtc,
                    r.CompletedAtUtc,
                    minutesByRunId.GetValueOrDefault(r.Id, 0)))
                .ToList();

            var runDto = orderedRuns.First(r => r.Id == updatedRun.Id);
            var registeredPlatforms = orderedRuns
                .Select(r => r.Platform)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            var progression = await PlayerProgressionQuery.ComputeForUserAsync(db, userId, ct);

            return TypedResults.Ok(new Response(
                userGame.Id,
                userGame.GameId,
                userGame.Platform,
                userGame.Status,
                userGame.CompletionTier,
                userGame.CompletionYear,
                userGame.ReplayCount,
                runDto,
                orderedRuns,
                registeredPlatforms,
                progression));
        }
        catch (DomainException ex)
        {
            if (ex.Message.Contains("já possui uma run cadastrada nesta plataforma", StringComparison.OrdinalIgnoreCase))
            {
                return TypedResults.Conflict(ex.Message);
            }

            return TypedResults.BadRequest(ex.Message);
        }
        catch (DbUpdateException)
        {
            return TypedResults.Conflict("Você já possui uma run cadastrada nesta plataforma para este jogo.");
        }
    }
}
