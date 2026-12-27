using Api.Endpoints;
using System.Security.Claims;
using Application.Contracts;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Domain.Services;
using Infrastructure.Data;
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
        group.MapPatch("/runs/{runId:guid}", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<Ok<Response>, BadRequest<string>, NotFound>> HandleAsync(
        Guid runId,
        Request request,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);

        var userGame = await db.UserGames
            .Include(ug => ug.Runs)
            .FirstOrDefaultAsync(ug => ug.UserId == userId && ug.Runs.Any(r => r.Id == runId), ct);

        if (userGame is null)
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

            canonicalPlatform = PlatformNormalizer.NormalizeOptionalUserPlatform(request.Platform)
                ?? request.Platform.Trim();
        }

        try
        {
            var now = timeProvider.GetUtcNow();
            var gameInfo = await db.Games
                .AsNoTracking()
                .Where(g => g.Id == userGame.GameId)
                .Select(g => new { g.FirstReleaseDate, g.ReleaseYear, g.MainStoryMinutes, g.ExplorerMinutes, g.CompletionistMinutes })
                .FirstOrDefaultAsync(ct);

            if (request.Status.HasValue && request.Status.Value != GameStatus.WantToPlay)
            {
                Game.EnsureStatusAllowed(gameInfo?.FirstReleaseDate, request.Status.Value, now);
            }

            var updatedRun = userGame.UpdateRun(
                runId,
                request.Status,
                request.CompletionTier,
                request.CompletedYear,
                now,
                canonicalPlatform,
                request.ClearCompletedYear,
                gameInfo?.ReleaseYear);

            if (updatedRun is null)
            {
                return TypedResults.NotFound();
            }

            userGame.AwardRunXp(
                gameInfo?.MainStoryMinutes, gameInfo?.ExplorerMinutes, gameInfo?.CompletionistMinutes,
                await VersionXp.CompletedInAnotherVersionAsync(db, userGame, ct));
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
            return TypedResults.BadRequest(ex.Message);
        }
    }
}
