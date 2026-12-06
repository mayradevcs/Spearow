using Application.DTOs;
using Domain.Entities;
using Domain.Enums;

namespace Application.Analytics;

public static class AnalyticsCalculator
{
    private static readonly HashSet<string> ActionRpgFamily = new(StringComparer.OrdinalIgnoreCase)
    {
        "Action RPG",
        "Ação e Aventura",
        "Aventura",
        "RPG"
    };

    private static readonly HashSet<string> PlatformerFamily = new(StringComparer.OrdinalIgnoreCase)
    {
        "Metroidvania",
        "Plataforma"
    };

    private sealed record CuratedFallback(string Title, int ReleaseYear, string Genre);

    private static readonly CuratedFallback[] CuratedFallbacks =
    [
        new("Sekiro: Shadows Die Twice", 2019, "Ação e Aventura"),
        new("Ori and the Will of the Wisps", 2020, "Metroidvania"),
        new("The Witcher 3: Wild Hunt", 2015, "Action RPG"),
        new("Uncharted 4: A Thief's End", 2016, "Aventura")
    ];

    public static AnalyticsDto Compute(
        IReadOnlyList<UserGameEntry> shelf,
        IReadOnlyList<Game> catalog,
        TimeProvider timeProvider)
    {
        var today = DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime);
        var yesterday = today.AddDays(-1);

        var counts = new Dictionary<string, int>
        {
            ["jogando-agora"] = shelf.Count(e => e.Status == ShelfStatus.JogandoAgora),
            ["quero-jogar"] = shelf.Count(e => e.Status == ShelfStatus.QueroJogar),
            ["finalizados"] = shelf.Count(e => e.Status == ShelfStatus.Finalizados),
            ["abandonados"] = shelf.Count(e => e.Status == ShelfStatus.Abandonados)
        };

        var totalGames = shelf.Count;
        var allLogs = shelf
            .SelectMany(e => e.Logs.Select(l => (Entry: e, Log: l)))
            .ToList();

        var timedLogs = allLogs.Where(x => x.Log.MinutesPlayed is > 0).ToList();
        var totalMinutes = timedLogs.Sum(x => x.Log.MinutesPlayed ?? 0);
        var totalSessions = timedLogs.Count;
        var avgMinutes = totalSessions > 0 ? (int)Math.Round((double)totalMinutes / totalSessions) : 0;

        var activeEntries = shelf.Where(e => e.Status == ShelfStatus.JogandoAgora).ToList();
        var activeAvgProgress = activeEntries.Count > 0
            ? (int)Math.Round(activeEntries.Average(e => e.PercentageReached))
            : 0;

        var completionRate = totalGames > 0
            ? (int)Math.Round((counts["finalizados"] * 100.0) / totalGames)
            : 0;

        var todaySummary = BuildDaySummary(today, allLogs);
        var yesterdaySummary = BuildDaySummary(yesterday, allLogs);

        var genreDistribution = BuildGenreDistribution(shelf, totalMinutes);
        var platformDistribution = BuildPlatformDistribution(shelf, totalMinutes);
        var dominantGenre = genreDistribution.FirstOrDefault()?.Name;

        var sessionRhythm = BuildSessionRhythm(timedLogs, today, yesterday);
        var recentSessions = allLogs
            .OrderByDescending(x => x.Log.SessionDate)
            .ThenByDescending(x => x.Log.Id)
            .Take(8)
            .Select(x => new RecentSessionDto(
                x.Log.Id,
                x.Entry.Id,
                x.Entry.Game?.Title ?? string.Empty,
                x.Entry.Platform,
                x.Log.PercentageReached,
                x.Log.MinutesPlayed,
                x.Log.Note,
                x.Log.SessionDate))
            .ToList();

        var recommendation = BuildRecommendation(shelf, catalog, genreDistribution);

        return new AnalyticsDto(
            today,
            counts,
            totalGames,
            totalMinutes,
            totalSessions,
            avgMinutes,
            activeAvgProgress,
            completionRate,
            dominantGenre,
            todaySummary,
            yesterdaySummary,
            genreDistribution,
            platformDistribution,
            sessionRhythm,
            recentSessions,
            recommendation);
    }

    private static DaySummaryDto BuildDaySummary(
        DateOnly date,
        List<(UserGameEntry Entry, GameProgressLog Log)> allLogs)
    {
        var dayLogs = allLogs.Where(x => x.Log.SessionDate == date).ToList();
        var minutes = dayLogs.Sum(x => x.Log.MinutesPlayed ?? 0);
        var titles = dayLogs
            .Select(x => x.Entry.Game?.Title)
            .Where(t => !string.IsNullOrWhiteSpace(t))
            .Cast<string>()
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        return new DaySummaryDto(date, minutes, titles);
    }

    private static List<DistributionItemDto> BuildGenreDistribution(
        IReadOnlyList<UserGameEntry> shelf,
        int totalMinutes)
    {
        var buckets = new Dictionary<string, (int Games, int Minutes)>(StringComparer.OrdinalIgnoreCase);
        foreach (var entry in shelf)
        {
            var entryMinutes = entry.Logs.Sum(l => l.MinutesPlayed ?? 0);
            var primaryGenre = entry.Game?.Genres.FirstOrDefault() ?? "Outros";
            buckets.TryGetValue(primaryGenre, out var acc);
            buckets[primaryGenre] = (acc.Games + 1, acc.Minutes + entryMinutes);
        }

        return FinalizeDistribution(buckets, shelf.Count, totalMinutes);
    }

    private static List<DistributionItemDto> BuildPlatformDistribution(
        IReadOnlyList<UserGameEntry> shelf,
        int totalMinutes)
    {
        var buckets = new Dictionary<string, (int Games, int Minutes)>(StringComparer.OrdinalIgnoreCase);
        foreach (var entry in shelf)
        {
            var entryMinutes = entry.Logs.Sum(l => l.MinutesPlayed ?? 0);
            buckets.TryGetValue(entry.Platform, out var acc);
            buckets[entry.Platform] = (acc.Games + 1, acc.Minutes + entryMinutes);
        }

        return FinalizeDistribution(buckets, shelf.Count, totalMinutes);
    }

    private static List<DistributionItemDto> FinalizeDistribution(
        Dictionary<string, (int Games, int Minutes)> buckets,
        int totalGames,
        int totalMinutes)
    {
        return buckets
            .Select(kvp =>
            {
                var share = totalMinutes > 0
                    ? (int)Math.Round((kvp.Value.Minutes * 100.0) / totalMinutes)
                    : totalGames > 0
                        ? (int)Math.Round((kvp.Value.Games * 100.0) / totalGames)
                        : 0;
                return new DistributionItemDto(kvp.Key, kvp.Value.Games, kvp.Value.Minutes, share);
            })
            .OrderByDescending(x => x.TotalMinutes)
            .ThenByDescending(x => x.GameCount)
            .ThenBy(x => x.Name, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    private static List<DailyRhythmBarDto> BuildSessionRhythm(
        List<(UserGameEntry Entry, GameProgressLog Log)> timedLogs,
        DateOnly today,
        DateOnly yesterday)
    {
        var grouped = timedLogs
            .GroupBy(x => x.Log.SessionDate)
            .Select(g => new { Date = g.Key, Minutes = g.Sum(x => x.Log.MinutesPlayed ?? 0) })
            .OrderByDescending(x => x.Date)
            .Take(7)
            .OrderBy(x => x.Date)
            .ToList();

        if (grouped.Count == 0) return [];
        var maxMinutes = grouped.Max(x => x.Minutes);

        return grouped
            .Select(x =>
            {
                var rawPct = maxMinutes > 0 ? (int)Math.Round((x.Minutes * 100.0) / maxMinutes) : 15;
                var heightPct = Math.Clamp(rawPct, 15, 100);
                var label = x.Date == today
                    ? "Hoje"
                    : x.Date == yesterday
                        ? "Ontem"
                        : x.Date.ToString("dd/MM");
                return new DailyRhythmBarDto(x.Date, label, x.Minutes, heightPct);
            })
            .ToList();
    }

    private static RecommendationDto? BuildRecommendation(
        IReadOnlyList<UserGameEntry> shelf,
        IReadOnlyList<Game> catalog,
        IReadOnlyList<DistributionItemDto> genreDistribution)
    {
        if (shelf.Count == 0 || genreDistribution.Count == 0)
        {
            return null;
        }

        var dominant = genreDistribution[0];
        var playerGenres = genreDistribution.Select(g => g.Name).ToList();
        var ownedIds = shelf.Select(e => e.GameId).ToHashSet();
        var ownedTitles = shelf
            .Select(e => e.Game?.Title)
            .Where(t => !string.IsNullOrWhiteSpace(t))
            .ToHashSet(StringComparer.OrdinalIgnoreCase)!;

        var candidates = catalog
            .Where(g => !ownedIds.Contains(g.Id) && !ownedTitles.Contains(g.Title))
            .ToList();

        if (candidates.Count > 0)
        {
            var best = candidates
                .Select(g =>
                {
                    var gameGenre = g.Genres.FirstOrDefault() ?? "Outros";
                    var domScore = GenreAffinity(gameGenre, dominant.Name);
                    var maxAny = playerGenres.Max(pg => GenreAffinity(gameGenre, pg));
                    return (Game: g, Genre: gameGenre, Score: domScore * 10 + maxAny);
                })
                .OrderByDescending(x => x.Score)
                .First();

            return new RecommendationDto(
                best.Game.Id,
                best.Game.Title,
                best.Game.CoverUrl,
                best.Game.ReleaseYear,
                best.Genre,
                $"Combina com seu perfil focado em {dominant.Name} ({dominant.SharePct}%).",
                true,
                playerGenres.Take(3).ToList());
        }

        var fallback = CuratedFallbacks
            .Where(f => !ownedTitles.Contains(f.Title))
            .OrderByDescending(f => GenreAffinity(f.Genre, dominant.Name))
            .FirstOrDefault();

        if (fallback is null) return null;

        return new RecommendationDto(
            null,
            fallback.Title,
            null,
            fallback.ReleaseYear,
            fallback.Genre,
            $"Sugestão curada para quem joga {dominant.Name} ({dominant.SharePct}%).",
            false,
            playerGenres.Take(3).ToList());
    }

    private static int GenreAffinity(string a, string b)
    {
        if (string.Equals(a, b, StringComparison.OrdinalIgnoreCase)) return 100;
        if (ActionRpgFamily.Contains(a) && ActionRpgFamily.Contains(b)) return 75;
        if (PlatformerFamily.Contains(a) && PlatformerFamily.Contains(b)) return 75;
        return 25;
    }
}
