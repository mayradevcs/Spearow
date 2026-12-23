using Application.DTOs;
using Domain.Enums;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Profile;

internal static class ProfileTelemetryQuery
{
    public static async Task<PublicTelemetrySummaryDto> ComputeForUserAsync(
        AppDbContext db,
        Guid targetUserId,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userGames = await db.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == targetUserId)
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
                    g.Genres,
                    g.FranchiseName
                })
            .ToListAsync(ct);

        var userGameIds = userGames.Select(x => x.UserGameId).Distinct().ToList();
        var runsByUserGameId = userGameIds.Count == 0
            ? new Dictionary<Guid, List<(GameStatus Status, bool IsReplay)>>()
            : (await db.CampaignRuns
                .AsNoTracking()
                .Where(r => userGameIds.Contains(r.UserGameId))
                .Select(r => new { r.UserGameId, r.Status, r.IsReplay })
                .ToListAsync(ct))
                .GroupBy(r => r.UserGameId)
                .ToDictionary(
                    g => g.Key,
                    g => g.Select(r => (r.Status, r.IsReplay)).ToList());

        var sessions = await db.GameSessions
            .AsNoTracking()
            .Where(s => s.UserId == targetUserId)
            .Select(s => new { s.GameId, s.DurationMinutes, s.PlayedAt })
            .ToListAsync(ct);

        var today = DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime);
        var weekCutoff = today.AddDays(-6);

        var totalSessions = sessions.Count;
        var playingCount = userGames.Count(x => x.Status == GameStatus.Playing);
        var wantToPlayCount = userGames.Count(x => x.Status == GameStatus.WantToPlay);
        var completedCount = userGames.Count(x => x.Status == GameStatus.Completed);
        var abandonedOrPausedCount = userGames.Count(x => x.Status is GameStatus.Paused or GameStatus.Dropped);

        var replayedCount = userGames.Count(ug =>
        {
            if (!runsByUserGameId.TryGetValue(ug.UserGameId, out var runs))
            {
                return false;
            }

            return runs.Count(r => r.Status == GameStatus.Completed) > 1 ||
                   (ug.Status == GameStatus.Completed && runs.Any(r => r.IsReplay));
        });

        var playedThisWeekCount = sessions
            .Where(s => DateOnly.FromDateTime(s.PlayedAt.UtcDateTime) >= weekCutoff)
            .Select(s => s.GameId)
            .Distinct()
            .Count();

        var minutesByGameId = sessions
            .GroupBy(s => s.GameId)
            .ToDictionary(g => g.Key, g => g.Sum(s => s.DurationMinutes));

        var eligible = userGames
            .Where(x => x.Status is GameStatus.Playing or GameStatus.Completed)
            .ToList();

        var allGenres = BuildRanking(
            eligible,
            minutesByGameId,
            x => x.GameId,
            x => x.Genres.FirstOrDefault(g => !string.IsNullOrWhiteSpace(g))?.Trim() ?? "Outros");

        var allPlatforms = BuildRanking(
            eligible,
            minutesByGameId,
            x => x.GameId,
            x =>
            {
                var raw = x.PlayedPlatform ?? x.Platform;
                return IgdbPlatformNormalizer.NormalizeOptionalUserPlatform(raw)
                    ?? (string.IsNullOrWhiteSpace(raw) ? "PC" : raw.Trim());
            });

        var topGenres = allGenres.Take(4).ToList();
        var topPlatforms = allPlatforms.Take(4).ToList();
        var favoriteGenre = topGenres.FirstOrDefault() is { } topGenre
            ? new TelemetryFavoriteGenreDto(topGenre.Name, topGenre.SharePct, topGenre.Count)
            : null;

        var mostReplayedFranchise = ComputeMostReplayedFranchise(userGames.Select(ug =>
        {
            var runs = runsByUserGameId.GetValueOrDefault(ug.UserGameId) ?? [];
            var replayRuns = runs.Count(r => r.IsReplay);
            var activeRuns = runs.Count(r => r.Status != GameStatus.WantToPlay);
            var hasReplay = replayRuns > 0 || activeRuns > 1;
            var campaignsCount = Math.Max(activeRuns, replayRuns + 1);
            var name = !string.IsNullOrWhiteSpace(ug.FranchiseName)
                ? ug.FranchiseName.Trim()
                : ug.Title;
            return (Name: name, HasReplay: hasReplay, CampaignsCount: campaignsCount, ReplayRuns: replayRuns);
        }));

        return new PublicTelemetrySummaryDto(
            totalSessions,
            playingCount,
            playedThisWeekCount,
            wantToPlayCount,
            completedCount,
            replayedCount,
            abandonedOrPausedCount,
            favoriteGenre,
            mostReplayedFranchise,
            allPlatforms.Count,
            topGenres,
            topPlatforms);
    }

    private static List<TelemetryRankingItemDto> BuildRanking<T>(
        IReadOnlyList<T> eligible,
        Dictionary<Guid, int> minutesByGameId,
        Func<T, Guid> gameIdSelector,
        Func<T, string> keySelector)
    {
        if (eligible.Count == 0)
        {
            return [];
        }

        var buckets = new Dictionary<string, (int Count, int TotalMinutes)>(StringComparer.OrdinalIgnoreCase);
        foreach (var item in eligible)
        {
            var key = keySelector(item);
            var minutes = minutesByGameId.GetValueOrDefault(gameIdSelector(item), 0);
            buckets.TryGetValue(key, out var current);
            buckets[key] = (current.Count + 1, current.TotalMinutes + minutes);
        }

        var total = eligible.Count;
        return buckets
            .Select(kvp => new
            {
                Name = kvp.Key,
                kvp.Value.Count,
                kvp.Value.TotalMinutes,
                SharePct = (int)Math.Round(kvp.Value.Count * 100.0 / total)
            })
            .OrderByDescending(x => x.Count)
            .ThenByDescending(x => x.TotalMinutes)
            .ThenBy(x => x.Name, StringComparer.OrdinalIgnoreCase)
            .Select(x => new TelemetryRankingItemDto(x.Name, x.SharePct, x.Count))
            .ToList();
    }

    private static TelemetryMostReplayedDto? ComputeMostReplayedFranchise(
        IEnumerable<(string Name, bool HasReplay, int CampaignsCount, int ReplayRuns)> entries)
    {
        var best = entries
            .Where(x => x.HasReplay && !string.IsNullOrWhiteSpace(x.Name))
            .GroupBy(x => x.Name, StringComparer.OrdinalIgnoreCase)
            .Select(g => new
            {
                Name = g.First().Name,
                CampaignsCount = g.Sum(x => x.CampaignsCount),
                ReplayRuns = g.Sum(x => x.ReplayRuns)
            })
            .OrderByDescending(x => x.CampaignsCount)
            .ThenByDescending(x => x.ReplayRuns)
            .ThenBy(x => x.Name, StringComparer.OrdinalIgnoreCase)
            .FirstOrDefault();

        return best is null
            ? null
            : new TelemetryMostReplayedDto(best.Name, best.CampaignsCount);
    }
}
