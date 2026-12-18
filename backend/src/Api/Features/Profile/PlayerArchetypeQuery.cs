using Domain.Services;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Profile;

internal static class PlayerArchetypeQuery
{
    public static async Task<PlayerArchetypeSummary> ComputeForUserAsync(
        AppDbContext db,
        Guid userId,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var now = timeProvider.GetUtcNow();

        var userGames = await db.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == userId)
            .Join(
                db.Games.AsNoTracking(),
                ug => ug.GameId,
                g => g.Id,
                (ug, g) => new
                {
                    UserGameId = ug.Id,
                    ug.GameId,
                    ug.Status,
                    ug.Platform,
                    ug.PlayedPlatform,
                    g.Title,
                    g.CoverUrl,
                    g.Slug,
                    g.ReleaseYear,
                    g.Genres,
                    g.Themes,
                    g.MainStoryMinutes,
                    g.FranchiseName
                })
            .ToListAsync(ct);

        if (userGames.Count == 0)
        {
            return PlayerArchetypeCalculator.Calculate([], now);
        }

        var userGameIds = userGames.Select(x => x.UserGameId).Distinct().ToList();

        var runsByUserGameId = (await db.CampaignRuns
            .AsNoTracking()
            .Where(r => userGameIds.Contains(r.UserGameId))
            .Select(r => new
            {
                r.UserGameId,
                Input = new ArchetypeRunInput(
                    r.Platform,
                    r.Status,
                    r.CompletionTier,
                    r.CompletedYear,
                    r.IsReplay,
                    r.CompletedAtUtc)
            })
            .ToListAsync(ct))
            .GroupBy(x => x.UserGameId)
            .ToDictionary(g => g.Key, g => (IReadOnlyList<ArchetypeRunInput>)g.Select(x => x.Input).ToList());

        var sessionAggregatesByGameId = (await db.GameSessions
            .AsNoTracking()
            .Where(s => s.UserId == userId)
            .Select(s => new { s.GameId, s.PlayedAt })
            .ToListAsync(ct))
            .GroupBy(s => s.GameId)
            .ToDictionary(
                g => g.Key,
                g => (Count: g.Count(), LastSessionAtUtc: (DateTimeOffset?)g.Max(s => s.PlayedAt)));

        var inputs = userGames.Select(ug =>
        {
            var hasSessions = sessionAggregatesByGameId.TryGetValue(ug.GameId, out var sessionAgg);
            return new ArchetypeGameInput(
                GameId: ug.GameId,
                Slug: ug.Slug,
                CurrentStatus: ug.Status,
                ReleaseYear: ug.ReleaseYear,
                Genres: ug.Genres,
                Themes: ug.Themes,
                MainStoryMinutes: ug.MainStoryMinutes,
                Runs: runsByUserGameId.TryGetValue(ug.UserGameId, out var runs) ? runs : [],
                SessionCount: hasSessions ? sessionAgg.Count : 0,
                LastSessionAtUtc: hasSessions ? sessionAgg.LastSessionAtUtc : null,
                Keywords: null,
                Franchise: ug.FranchiseName,
                Collection: null,
                Title: ug.Title,
                CoverUrl: ug.CoverUrl,
                Platform: ug.PlayedPlatform ?? ug.Platform);
        });

        return PlayerArchetypeCalculator.Calculate(inputs, now);
    }
}
