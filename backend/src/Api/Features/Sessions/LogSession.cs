using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Api.Features.Shelf;
using Application.Abstractions;
using Application.Contracts;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Sessions;

public static class LogSession
{
    public sealed record Request(
        [Range(1, int.MaxValue)] int? IgdbId = null,
        string? Title = null,
        string? Slug = null,
        string? CoverUrl = null,
        int? ReleaseYear = null,
        [Range(15, 1440)] int DurationMinutes = 0,
        DateTimeOffset? PlayedAt = null,
        [MaxLength(140)] string? CheckpointNote = null,
        Guid? ShelfEntryId = null,
        Guid? GameId = null,
        IReadOnlyList<string>? Genres = null,
        IReadOnlyList<string>? Platforms = null,
        IReadOnlyList<string>? Themes = null,
        IReadOnlyList<string>? GameModes = null,
        string? Developer = null,
        int? TimeToBeatHastilyMinutes = null,
        int? TimeToBeatNormallyMinutes = null,
        int? TimeToBeatCompletelyMinutes = null,
        string? Summary = null,
        Guid? CampaignRunId = null,
        int? VersionParent = null,
        DateTimeOffset? FirstReleaseDate = null);

    public sealed record Response(
        Guid SessionId,
        Guid GameId,
        int IgdbId,
        string Title,
        int DurationMinutes,
        DateTimeOffset PlayedAt,
        string? CheckpointNote,
        GameStatus Status,
        string? LastCheckpointNote,
        Guid? CampaignRunId = null);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPost("/sessions", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<Created<Response>, BadRequest<string>>> HandleAsync(
        Request request,
        ClaimsPrincipal user,
        AppDbContext db,
        IGameCatalogProvider catalogProvider,
        IGameDurationProvider durationProvider,
        TimeProvider timeProvider,
        ILoggerFactory loggerFactory,
        CancellationToken ct)
    {
        var rawUserId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(rawUserId, out var userId))
        {
            throw new UnauthorizedAccessException();
        }

        var playedAt = request.PlayedAt ?? timeProvider.GetUtcNow();

        try
        {
            var canonicalPlatforms = IgdbPlatformNormalizer.NormalizeLabels(request.Platforms);
            Game? game = null;
            var targetId = request.ShelfEntryId ?? request.GameId;

            if (targetId.HasValue && targetId.Value != Guid.Empty)
            {
                var resolvedGameId = await db.UserGames
                    .AsNoTracking()
                    .Where(ug => ug.UserId == userId && (ug.Id == targetId.Value || ug.GameId == targetId.Value))
                    .Select(ug => (Guid?)ug.GameId)
                    .FirstOrDefaultAsync(ct) ?? targetId.Value;

                game = await db.Games.FirstOrDefaultAsync(g => g.Id == resolvedGameId, ct);
                if (game is null)
                {
                    return TypedResults.BadRequest("Jogo não encontrado para registrar sessão.");
                }

                game.UpdateMetadata(
                    request.CoverUrl,
                    request.ReleaseYear,
                    request.Genres,
                    canonicalPlatforms,
                    request.TimeToBeatHastilyMinutes,
                    request.TimeToBeatNormallyMinutes,
                    request.TimeToBeatCompletelyMinutes,
                    request.Summary,
                    request.Developer,
                    request.Themes,
                    gameModes: null,
                    firstReleaseDate: request.FirstReleaseDate);
            }
            else
            {
                if (request.IgdbId is null or <= 0 ||
                    string.IsNullOrWhiteSpace(request.Title) ||
                    string.IsNullOrWhiteSpace(request.Slug))
                {
                    return TypedResults.BadRequest("Informe IgdbId, Title e Slug ou ShelfEntryId.");
                }

                var (editionError, catalogGame) = await GameEditionRegistrationGuard.ValidateAndFetchAsync(
                    request.IgdbId.Value,
                    request.Title,
                    request.VersionParent,
                    catalogProvider,
                    ct,
                    loggerFactory.CreateLogger("Api.Features.Sessions.LogSession"));
                if (editionError is not null)
                {
                    return TypedResults.BadRequest(editionError);
                }

                var effectivePlatforms = canonicalPlatforms.Count > 0
                    ? canonicalPlatforms
                    : IgdbPlatformNormalizer.NormalizeLabels(catalogGame?.Platforms);
                var effectiveSummary = string.IsNullOrWhiteSpace(request.Summary) ? catalogGame?.Summary : request.Summary;
                var effectiveDeveloper = string.IsNullOrWhiteSpace(request.Developer) ? catalogGame?.Developer : request.Developer;
                var effectiveThemes = request.Themes is { Count: > 0 } ? request.Themes : catalogGame?.Themes;
                var effectiveGenres = request.Genres is { Count: > 0 } ? request.Genres : catalogGame?.Genres;

                var effectiveFirstReleaseDate = catalogGame?.FirstReleaseDate ?? request.FirstReleaseDate;
                game = await db.Games.FirstOrDefaultAsync(g => g.IgdbId == request.IgdbId.Value, ct);
                if (game is null)
                {
                    game = Game.Create(
                        request.IgdbId.Value,
                        request.Title,
                        request.Slug,
                        request.CoverUrl,
                        request.ReleaseYear ?? catalogGame?.ReleaseYear,
                        effectiveGenres,
                        effectivePlatforms,
                        timeToBeatHastilyMinutes: request.TimeToBeatHastilyMinutes,
                        timeToBeatNormallyMinutes: request.TimeToBeatNormallyMinutes,
                        timeToBeatCompletelyMinutes: request.TimeToBeatCompletelyMinutes,
                        summary: effectiveSummary,
                        developer: effectiveDeveloper,
                        themes: effectiveThemes,
                        gameModes: null,
                        franchiseSlug: catalogGame?.FranchiseSlug,
                        franchiseName: catalogGame?.FranchiseName,
                        firstReleaseDate: effectiveFirstReleaseDate);
                    db.Games.Add(game);
                }
                else
                {
                    game.UpdateMetadata(
                        request.CoverUrl,
                        request.ReleaseYear ?? catalogGame?.ReleaseYear,
                        effectiveGenres,
                        effectivePlatforms,
                        request.TimeToBeatHastilyMinutes,
                        request.TimeToBeatNormallyMinutes,
                        request.TimeToBeatCompletelyMinutes,
                        effectiveSummary,
                        effectiveDeveloper,
                        effectiveThemes,
                        gameModes: null,
                        franchiseSlug: catalogGame?.FranchiseSlug,
                        franchiseName: catalogGame?.FranchiseName,
                        firstReleaseDate: effectiveFirstReleaseDate);
                }
            }

            game.EnsureStatusAllowed(GameStatus.Playing, timeProvider.GetUtcNow());

            if (game.NeedsDurationSync())
            {
                var estimate = await durationProvider.ResolveAsync(
                    game.IgdbId,
                    game.Title,
                    game.ReleaseYear > 0 ? game.ReleaseYear : null,
                    game.Developer,
                    ct);

                game.ApplySyncedDurations(
                    estimate?.MainStoryMinutes,
                    estimate?.ExplorerMinutes,
                    estimate?.CompletionistMinutes,
                    estimate?.Source,
                    timeProvider.GetUtcNow());
            }

            var userGame = await db.UserGames
                .Include(ug => ug.Runs)
                .FirstOrDefaultAsync(ug => ug.UserId == userId && ug.GameId == game.Id, ct);
            if (userGame is null)
            {
                userGame = UserGame.CreateInWantToPlay(userId, game.Id, playedAt);
                db.UserGames.Add(userGame);
            }

            userGame.OnSessionRecorded(request.CheckpointNote, playedAt);

            var targetRunId = request.CampaignRunId.HasValue && userGame.Runs.Any(r => r.Id == request.CampaignRunId.Value)
                ? request.CampaignRunId.Value
                : userGame.GetActiveRun()?.Id;

            var session = GameSession.Create(
                userId,
                game.Id,
                request.DurationMinutes,
                playedAt,
                request.CheckpointNote,
                targetRunId);
            db.GameSessions.Add(session);

            await db.SaveChangesAsync(ct);

            var response = new Response(
                session.Id,
                game.Id,
                (int)game.IgdbId,
                game.Title,
                session.DurationMinutes,
                session.PlayedAt,
                session.CheckpointNote,
                userGame.Status,
                userGame.LastCheckpointNote,
                session.CampaignRunId);

            return TypedResults.Created($"/api/sessions/{session.Id}", response);
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }
    }
}
