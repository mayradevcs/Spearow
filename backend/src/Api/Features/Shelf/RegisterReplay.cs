using Domain.Services;
using Api.Endpoints;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Application.Contracts;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

public static class RegisterReplay
{
    public sealed record Request(
        [Required] string Platform,
        GameStatus Status = GameStatus.Playing,
        CompletionTier? CompletionTier = null,
        int? CompletedYear = null);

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
        IReadOnlyList<string> RegisteredPlatforms);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPost("/shelf/{userGameId:guid}/replays", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<Created<Response>, BadRequest<string>, NotFound>> HandleAsync(
        Guid userGameId,
        Request request,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);

        if (request.Status is not (GameStatus.Playing or GameStatus.Completed))
        {
            return TypedResults.BadRequest("Replay deve iniciar como Jogando ou ser registrado como Zerado.");
        }

        if (string.IsNullOrWhiteSpace(request.Platform))
        {
            return TypedResults.BadRequest("Plataforma é obrigatória.");
        }

        var canonicalPlatform = PlatformNormalizer.NormalizeOptionalUserPlatform(request.Platform)
            ?? request.Platform.Trim();

        var userGame = await db.UserGames
            .Include(ug => ug.Runs)
            .FirstOrDefaultAsync(ug => ug.UserId == userId && (ug.Id == userGameId || ug.GameId == userGameId), ct);

        if (userGame is null)
        {
            return TypedResults.NotFound();
        }

        try
        {
            var now = timeProvider.GetUtcNow();
            var gameInfo = await db.Games
                .AsNoTracking()
                .Where(g => g.Id == userGame.GameId)
                .Select(g => new { g.ReleaseYear, g.FirstReleaseDate, g.MainStoryMinutes, g.ExplorerMinutes, g.CompletionistMinutes })
                .FirstOrDefaultAsync(ct);

            Game.EnsureStatusAllowed(gameInfo?.FirstReleaseDate, request.Status, now);

            var run = userGame.AddRun(
                canonicalPlatform,
                request.Status,
                request.CompletionTier,
                request.CompletedYear,
                now,
                gameInfo?.ReleaseYear);

            db.CampaignRuns.Add(run);
            userGame.AwardRunXp(
                gameInfo?.MainStoryMinutes, gameInfo?.ExplorerMinutes, gameInfo?.CompletionistMinutes,
                await VersionXp.CompletedInAnotherVersionAsync(db, userGame, ct));
            await db.SaveChangesAsync(ct);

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
                    r.CompletedAtUtc))
                .ToList();

            var runDto = orderedRuns.First(r => r.Id == run.Id);
            var registeredPlatforms = orderedRuns
                .Select(r => r.Platform)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            return TypedResults.Created(
                $"/api/shelf/{userGame.Id}/runs/{run.Id}",
                new Response(
                    userGame.Id,
                    userGame.GameId,
                    userGame.Platform,
                    userGame.Status,
                    userGame.CompletionTier,
                    userGame.CompletionYear,
                    userGame.ReplayCount,
                    runDto,
                    orderedRuns,
                    registeredPlatforms));
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }
    }
}
