using System.Security.Claims;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

public static class BulkManageShelf
{
    public sealed record Request(
        IReadOnlyList<Guid> GameIds,
        string Action,
        GameStatus? Status = null);

    public sealed record Response(int AffectedCount);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPost("/shelf/bulk", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<Ok<Response>, BadRequest<string>>> HandleAsync(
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

        if (request.GameIds is null || request.GameIds.Count == 0)
        {
            return TypedResults.BadRequest("Selecione pelo menos um jogo.");
        }

        var distinctGameIds = request.GameIds.Distinct().ToList();
        if (distinctGameIds.Count > 100)
        {
            return TypedResults.BadRequest("Limite máximo de 100 jogos por operação em massa.");
        }

        var action = request.Action?.Trim().ToLowerInvariant();
        if (action == "move-status")
        {
            if (!request.Status.HasValue)
            {
                return TypedResults.BadRequest("Informe o status de destino.");
            }

            var targetStatus = request.Status.Value;
            var now = timeProvider.GetUtcNow();
            var userGames = await db.UserGames
                .Include(ug => ug.Runs)
                .Where(ug => ug.UserId == userId && distinctGameIds.Contains(ug.GameId))
                .ToListAsync(ct);

            var gameMetadata = await db.Games
                .AsNoTracking()
                .Where(g => distinctGameIds.Contains(g.Id))
                .ToDictionaryAsync(g => g.Id, g => new { g.ReleaseYear, g.FirstReleaseDate }, ct);

            try
            {
                foreach (var ug in userGames)
                {
                    gameMetadata.TryGetValue(ug.GameId, out var meta);
                    Game.EnsureStatusAllowed(meta?.FirstReleaseDate, targetStatus, now);
                    var defaultCompletionYear = targetStatus == GameStatus.Completed
                        ? (ug.CompletionYear ?? now.Year)
                        : ug.CompletionYear;
                    ug.ChangeStatus(
                        targetStatus,
                        now,
                        defaultCompletionYear,
                        ug.PlayedPlatform ?? ug.Platform,
                        meta?.ReleaseYear,
                        null,
                        ug.PlayedPlatform);
                }

                await db.SaveChangesAsync(ct);
                return TypedResults.Ok(new Response(userGames.Count));
            }
            catch (DomainException ex)
            {
                return TypedResults.BadRequest(ex.Message);
            }
        }

        if (action == "remove")
        {
            var userGames = await db.UserGames
                .Include(ug => ug.Runs)
                .Where(ug => ug.UserId == userId && distinctGameIds.Contains(ug.GameId))
                .ToListAsync(ct);

            var sessions = await db.GameSessions
                .Where(s => s.UserId == userId && distinctGameIds.Contains(s.GameId))
                .ToListAsync(ct);

            var entries = await db.UserGameEntries
                .Include(e => e.Logs)
                .Where(e => e.UserId == userId && distinctGameIds.Contains(e.GameId))
                .ToListAsync(ct);

            db.GameSessions.RemoveRange(sessions);
            db.UserGames.RemoveRange(userGames);
            db.UserGameEntries.RemoveRange(entries);

            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new Response(userGames.Count));
        }

        return TypedResults.BadRequest("Ação em massa inválida. Use 'move-status' ou 'remove'.");
    }
}
