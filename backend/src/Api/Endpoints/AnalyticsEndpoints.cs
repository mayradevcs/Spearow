using System.Security.Claims;
using Application.Analytics;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace Api.Endpoints;

public static class AnalyticsEndpoints
{
    private const string CatalogCacheKey = "analytics:catalog";
    private static readonly TimeSpan CatalogCacheDuration = TimeSpan.FromMinutes(5);

    public static void MapAnalyticsEndpoint(this RouteGroupBuilder api)
    {
        api.MapGet("/analytics", async (
            ClaimsPrincipal user,
            AppDbContext db,
            IMemoryCache cache,
            TimeProvider timeProvider,
            CancellationToken ct) =>
        {
            var userId = EndpointHelpers.GetUserId(user);
            var catalog = await cache.GetOrCreateAsync(CatalogCacheKey, async entry =>
            {
                entry.AbsoluteExpirationRelativeToNow = CatalogCacheDuration;
                entry.Size = 1;
                return await db.Games
                    .AsNoTracking()
                    .Select(g => new AnalyticsCalculator.AnalyticsCatalogGameProjection(
                        g.Id,
                        g.Title,
                        g.CoverUrl,
                        g.ReleaseYear,
                        g.Genres,
                        g.OfficialPlatforms))
                    .ToListAsync(ct);
            });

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
                    s.PlayedAt,
                    db.Dlcs.Where(d => d.Id == s.DlcId).Select(d => d.Name).FirstOrDefault(),
                    db.Dlcs.Where(d => d.Id == s.DlcId).Select(d => d.CoverUrl).FirstOrDefault()))
                .ToListAsync(ct);

            return TypedResults.Ok(
                AnalyticsCalculator.ComputeFromProjections(userGames, sessions, catalog!, timeProvider));
        }).RequireRateLimiting("api-read");
    }

}
