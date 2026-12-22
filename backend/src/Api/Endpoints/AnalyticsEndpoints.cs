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
            var catalog = await db.Games
                .AsNoTracking()
                .Select(g => new AnalyticsCalculator.AnalyticsCatalogGameProjection(
                    g.Id,
                    g.Title,
                    g.CoverUrl,
                    g.ReleaseYear,
                    g.Genres,
                    g.OfficialPlatforms))
                .ToListAsync(ct);

            var userGames = await db.UserGames
                .AsNoTracking()
                .Where(ug => ug.UserId == userId)
                .Join(
                    db.Games.AsNoTracking(),
                    ug => ug.GameId,
                    g => g.Id,
                    (ug, g) => new AnalyticsCalculator.AnalyticsUserGameProjection(
                        ug.Id,
                        g.Id,
                        g.Title,
                        ug.Platform,
                        ug.PlayedPlatform,
                        g.Genres,
                        ug.Status))
                .ToListAsync(ct);

            var sessions = await db.GameSessions
                .AsNoTracking()
                .Where(s => s.UserId == userId)
                .Select(s => new AnalyticsCalculator.AnalyticsSessionProjection(
                    s.Id,
                    s.GameId,
                    s.DurationMinutes,
                    s.CheckpointNote,
                    s.PlayedAt))
                .ToListAsync(ct);

            return TypedResults.Ok(
                AnalyticsCalculator.ComputeFromProjections(userGames, sessions, catalog, timeProvider));
        }).RequireRateLimiting("api-read");
    }

}
