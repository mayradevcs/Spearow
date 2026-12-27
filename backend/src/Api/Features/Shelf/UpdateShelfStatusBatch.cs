using Api.Endpoints;
using System.Security.Claims;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

public static class UpdateShelfStatusBatch
{
    public const int MaxGames = 500;

    public sealed record Request(IReadOnlyList<Guid> GameIds, GameStatus Status);

    public sealed record Response(int UpdatedCount);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPost("/shelf/status", HandleAsync)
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
        var userId = EndpointHelpers.GetUserId(user);
        var gameIds = request.GameIds?.Distinct().ToList() ?? [];

        if (gameIds.Count is 0 or > MaxGames)
        {
            return TypedResults.BadRequest($"Selecione de 1 a {MaxGames} jogos.");
        }

        // Quem já está no destino fica como está (ano e nível preservados).
        var userGames = await db.UserGames
            .Include(ug => ug.Runs)
            .Where(ug => ug.UserId == userId && gameIds.Contains(ug.GameId) && ug.Status != request.Status)
            .ToListAsync(ct);

        var games = await db.Games
            .AsNoTracking()
            .Where(g => gameIds.Contains(g.Id))
            .Select(g => new UpdateShelfStatus.GameInfo(g.Id, g.Title, g.ReleaseYear, g.FirstReleaseDate, g.MainStoryMinutes, g.ExplorerMinutes, g.CompletionistMinutes))
            .ToDictionaryAsync(g => g.Id, ct);

        var now = timeProvider.GetUtcNow();
        foreach (var userGame in userGames)
        {
            var game = games.GetValueOrDefault(userGame.GameId);
            var platform = request.Status == GameStatus.Completed
                ? userGame.PlayedPlatform ?? userGame.Platform
                : null;

            try
            {
                await UpdateShelfStatus.ApplyAsync(
                    userGame, game, new UpdateShelfStatus.Request(request.Status, Platform: platform), now, db, ct);
            }
            catch (DomainException ex)
            {
                // Tudo ou nada: nenhum jogo é salvo se um deles for recusado.
                return TypedResults.BadRequest($"{game?.Title}: {ex.Message}");
            }
        }

        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new Response(userGames.Count));
    }
}
