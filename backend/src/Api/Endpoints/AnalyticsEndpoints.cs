using System.Security.Claims;
using Application.Analytics;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Endpoints;

public static class AnalyticsEndpoints
{
    public static void MapAnalyticsEndpoint(this RouteGroupBuilder api)
    {
        api.MapGet("/analytics", async (
            ClaimsPrincipal user,
            AppDbContext db,
            TimeProvider timeProvider,
            CancellationToken ct) =>
        {
            var userId = EndpointHelpers.GetUserId(user);
            var catalog = await db.Games.AsNoTracking().ToListAsync(ct);
            var catalogById = catalog.ToDictionary(g => g.Id);

            var userGamesRaw = await db.UserGames
                .AsNoTracking()
                .Where(ug => ug.UserId == userId)
                .ToListAsync(ct);

            var sessions = await db.GameSessions
                .AsNoTracking()
                .Where(s => s.UserId == userId)
                .ToListAsync(ct);

            var userGames = userGamesRaw
                .Where(ug => catalogById.ContainsKey(ug.GameId))
                .Select(ug => (ug, catalogById[ug.GameId]))
                .ToList();

            return TypedResults.Ok(
                AnalyticsCalculator.ComputeFromUserGames(userGames, sessions, catalog, timeProvider));
        }).RequireRateLimiting("api-read");
    }

}
