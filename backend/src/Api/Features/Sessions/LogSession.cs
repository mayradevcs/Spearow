using Api.Endpoints;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Api.Features.Games;
using Api.Features.Shelf;
using Application.Abstractions;
using Application.Contracts;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Domain.Services;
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
        [Range(GameSession.MinDurationMinutes, GameSession.MaxDurationMinutes)] int DurationMinutes = 0,
        DateTimeOffset? PlayedAt = null,
        [MaxLength(GameSession.MaxCheckpointLength)] string? CheckpointNote = null,
        Guid? ShelfEntryId = null,
        Guid? GameId = null,
        Guid? CampaignRunId = null,
        int? VersionParent = null,
        [MaxLength(UserGame.MaxPlayedPlatformLength)] string? Platform = null,
        long? DlcIgdbId = null);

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
        var userId = EndpointHelpers.GetUserId(user);

        var playedAt = (request.PlayedAt ?? timeProvider.GetUtcNow()).ToUniversalTime();

        try
        {
            GameSession.EnsurePlayedAtAllowed(playedAt, timeProvider.GetUtcNow());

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
                    db,
                    ct,
                    loggerFactory.CreateLogger("Api.Features.Sessions.LogSession"));
                if (editionError is not null)
                {
                    return TypedResults.BadRequest(editionError);
                }

                game = await db.Games.FirstOrDefaultAsync(g => g.IgdbId == request.IgdbId.Value, ct);
                if (game is null)
                {
                    if (catalogGame is null)
                    {
                        return TypedResults.BadRequest(CatalogGameFactory.UnavailableMessage);
                    }

                    game = CatalogGameFactory.Create(catalogGame);
                    db.Games.Add(game);
                }
                else if (catalogGame is not null)
                {
                    game.ApplyCatalog(catalogGame, catalogProvider.SupportsAggregatedPlatforms);
                }
            }

            game.EnsureStatusAllowed(GameStatus.Playing, timeProvider.GetUtcNow());

            await GameDurationSync.ApplyIfNeededAsync(game, durationProvider, timeProvider.GetUtcNow(), ct);

            var userGame = await db.UserGames
                .Include(ug => ug.Runs)
                .FirstOrDefaultAsync(ug => ug.UserId == userId && ug.GameId == game.Id, ct);
            if (userGame is null)
            {
                userGame = UserGame.CreateInWantToPlay(userId, game.Id, playedAt);
                db.UserGames.Add(userGame);
            }

            var targetRun = userGame.Runs.FirstOrDefault(r => r.Id == request.CampaignRunId)
                ?? userGame.GetActiveRun();
            var targetRunId = targetRun?.Id;

            // Sessão de DLC não mexe no jogo base: nem status, nem nota do card.
            Guid? dlcId = null;
            if (request.DlcIgdbId is { } dlcIgdbId)
            {
                var dlc = await DlcMarks.FindForGameAsync(db, dlcIgdbId, game.Id, ct);
                if (dlc is null || targetRun is null)
                {
                    return TypedResults.BadRequest("Esta DLC não pertence a este jogo.");
                }

                var mark = await db.RunDlcs.FirstOrDefaultAsync(
                    m => m.CampaignRunId == targetRun.Id && m.DlcId == dlc.Id,
                    ct);
                if (mark is null)
                {
                    mark = RunDlc.Create(targetRun, dlc.Id, playedAt);
                    db.RunDlcs.Add(mark);
                }

                mark.OnSessionRecorded(targetRun, playedAt);
                dlcId = dlc.Id;
            }
            else
            {
                var hasNewerSession = await db.GameSessions.AnyAsync(
                    s => s.UserId == userId && s.GameId == game.Id && s.DlcId == null && s.PlayedAt > playedAt,
                    ct);
                userGame.OnSessionRecorded(
                    request.CheckpointNote,
                    playedAt,
                    isLatestSession: !hasNewerSession,
                    platform: PlatformNormalizer.NormalizePlayedPlatform(request.Platform));
                // A primeira sessão pode ter criado a plataforma da run ativa.
                targetRunId = userGame.Runs.FirstOrDefault(r => r.Id == request.CampaignRunId)?.Id
                    ?? userGame.GetActiveRun()?.Id;
            }

            var session = GameSession.Create(
                userId,
                game.Id,
                request.DurationMinutes,
                playedAt,
                request.CheckpointNote,
                targetRunId,
                dlcId);
            db.GameSessions.Add(session);

            await db.SaveChangesAsync(ct);

            var response = new Response(
                session.Id,
                game.Id,
                game.IgdbId.ToIgdbInt(),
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
