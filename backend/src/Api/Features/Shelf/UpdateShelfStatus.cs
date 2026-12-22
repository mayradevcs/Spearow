using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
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

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPatch("/shelf/{gameId:guid}/status", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<Ok<Response>, BadRequest<string>, Conflict<string>, NotFound>> HandleAsync(
        Guid gameId,
        Request request,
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

        var userGame = await db.UserGames
            .Include(ug => ug.Runs)
            .FirstOrDefaultAsync(ug => ug.UserId == userId && (ug.GameId == gameId || ug.Id == gameId), ct);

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
                .Select(g => new { g.ReleaseYear, g.FirstReleaseDate })
                .FirstOrDefaultAsync(ct);

            Game.EnsureStatusAllowed(gameInfo?.FirstReleaseDate, request.Status, now);

            var rawPlayedPlatform = request.PlayedPlatform ?? request.Platform;
            var normalizedPlayedPlatform = IgdbPlatformNormalizer.NormalizeOptionalUserPlatform(rawPlayedPlatform)
                ?? (string.IsNullOrWhiteSpace(rawPlayedPlatform) ? null : rawPlayedPlatform.Trim());

            userGame.ChangeStatus(
                request.Status,
                now,
                request.CompletionYear,
                normalizedPlayedPlatform,
                gameInfo?.ReleaseYear,
                request.CheckpointNote,
                normalizedPlayedPlatform,
                request.CompletionTier);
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
            if (ex.Message.Contains("já possui um registro na plataforma", StringComparison.OrdinalIgnoreCase))
            {
                return TypedResults.Conflict(ex.Message);
            }

            return TypedResults.BadRequest(ex.Message);
        }
    }
}
