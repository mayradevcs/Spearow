using Domain.Services;
using Api.Endpoints;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

public static class UpdateShelfStatus
{
    public sealed record Request(
        GameStatus Status,
        int? CompletionYear = null,
        string? Platform = null,
        [MaxLength(UserGame.MaxCheckpointLength)] string? CheckpointNote = null,
        [MaxLength(UserGame.MaxPlayedPlatformLength)] string? PlayedPlatform = null,
        CompletionTier? CompletionTier = null);

    public sealed record Response(
        Guid GameId,
        GameStatus Status,
        string? LastCheckpointNote,
        DateTimeOffset UpdatedAt,
        string Platform = "PC",
        int? CompletionYear = null,
        string? PlayedPlatform = null,
        CompletionTier CompletionTier = Domain.Enums.CompletionTier.None);

    internal sealed record GameInfo(
        Guid Id,
        string Title,
        int? ReleaseYear,
        DateTimeOffset? FirstReleaseDate,
        int? MainStoryMinutes,
        int? ExplorerMinutes,
        int? CompletionistMinutes);

    /// <summary>Regra de mudança de status, compartilhada com a edição em massa.</summary>
    internal static async Task ApplyAsync(
        UserGame userGame,
        GameInfo? gameInfo,
        Request request,
        DateTimeOffset now,
        AppDbContext db,
        CancellationToken ct)
    {
        Game.EnsureStatusAllowed(gameInfo?.FirstReleaseDate, request.Status, now);

        var rawPlayedPlatform = request.PlayedPlatform ?? request.Platform;
        var normalizedPlayedPlatform = PlatformNormalizer.NormalizePlayedPlatform(rawPlayedPlatform);

        userGame.ChangeStatus(
            request.Status,
            now,
            request.CompletionYear,
            normalizedPlayedPlatform,
            gameInfo?.ReleaseYear,
            request.CheckpointNote,
            normalizedPlayedPlatform,
            request.CompletionTier);
        userGame.AwardRunXp(
            gameInfo?.MainStoryMinutes, gameInfo?.ExplorerMinutes, gameInfo?.CompletionistMinutes,
            await VersionXp.CompletedInAnotherVersionAsync(db, userGame, ct));
    }

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPatch("/shelf/{gameId:guid}/status", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<Ok<Response>, BadRequest<string>, NotFound>> HandleAsync(
        Guid gameId,
        Request request,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);

        var userGame = await db.UserGames
            .Include(ug => ug.Runs)
            .FirstOrDefaultAsync(ug => ug.UserId == userId && (ug.GameId == gameId || ug.Id == gameId), ct);

        if (userGame is null)
        {
            return TypedResults.NotFound();
        }

        try
        {
            var gameInfo = await db.Games
                .AsNoTracking()
                .Where(g => g.Id == userGame.GameId)
                .Select(g => new GameInfo(g.Id, g.Title, g.ReleaseYear, g.FirstReleaseDate, g.MainStoryMinutes, g.ExplorerMinutes, g.CompletionistMinutes))
                .FirstOrDefaultAsync(ct);

            await ApplyAsync(userGame, gameInfo, request, timeProvider.GetUtcNow(), db, ct);
            await db.SaveChangesAsync(ct);

            return TypedResults.Ok(new Response(
                userGame.GameId,
                userGame.Status,
                userGame.LastCheckpointNote,
                userGame.UpdatedAt,
                userGame.Platform,
                userGame.CompletionYear,
                userGame.PlayedPlatform,
                userGame.CompletionTier));
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }
    }
}
