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

    private sealed record AnalyticsShelfItem(
        Guid Id,
        Guid GameId,
        string Title,
        string Platform,
        string PrimaryGenre,
        ShelfStatus Status,
        int PercentageReached);

    private sealed record AnalyticsSessionItem(
        Guid Id,
        Guid ShelfEntryId,
        Guid GameId,
        string GameTitle,
        string Platform,
        int PercentageReached,
        int? MinutesPlayed,
        string? Note,
        DateOnly SessionDate,
        DateTimeOffset SortTimestamp);

    public static AnalyticsDto Compute(
        IReadOnlyList<UserGameEntry> shelf,
        IReadOnlyList<Game> catalog,
        TimeProvider timeProvider)
    {
        var shelfItems = shelf
            .Select(e => new AnalyticsShelfItem(
                e.Id,
                e.GameId,
                e.Game?.Title ?? string.Empty,
                e.Platform,
                e.Game?.Genres.FirstOrDefault() ?? "Outros",
                e.Status,
                e.PercentageReached))
            .ToList();

        var sessionItems = shelf
            .SelectMany(e => e.Logs.Select(l => new AnalyticsSessionItem(
                l.Id,
                e.Id,
                e.GameId,
                e.Game?.Title ?? string.Empty,
                e.Platform,
                l.PercentageReached,
                l.MinutesPlayed,
                l.Note,
                l.SessionDate,
                new DateTimeOffset(l.SessionDate.ToDateTime(TimeOnly.MinValue), TimeSpan.Zero))))
            .ToList();

        return ComputeCore(shelfItems, sessionItems, catalog, timeProvider);
    }

    public static AnalyticsDto ComputeFromUserGames(
        IReadOnlyList<(UserGame UserGame, Game Game)> userGames,
        IReadOnlyList<GameSession> sessions,
        IReadOnlyList<Game> catalog,
        TimeProvider timeProvider)
    {
        var byGameId = userGames.ToDictionary(x => x.Game.Id, x => x);

        var shelfItems = userGames
            .Select(x => new AnalyticsShelfItem(
                x.UserGame.Id,
                x.Game.Id,
                x.Game.Title,
                x.UserGame.PlayedPlatform ?? x.UserGame.Platform,
                x.Game.Genres.FirstOrDefault() ?? "Outros",
                MapStatus(x.UserGame.Status),
                0))
            .ToList();

        var sessionItems = sessions
            .Select(s =>
            {
                byGameId.TryGetValue(s.GameId, out var matched);
                var game = matched.Game ?? catalog.FirstOrDefault(g => g.Id == s.GameId);
                var platform = matched.UserGame?.PlayedPlatform
                    ?? matched.UserGame?.Platform
                    ?? game?.OfficialPlatforms.FirstOrDefault()
                    ?? "PC";

                return new AnalyticsSessionItem(
                    s.Id,
                    matched.UserGame?.Id ?? s.GameId,
                    s.GameId,
                    game?.Title ?? string.Empty,
                    platform,
                    0,
                    s.DurationMinutes,
                    s.CheckpointNote,
                    DateOnly.FromDateTime(s.PlayedAt.UtcDateTime),
                    s.PlayedAt);
            })
            .ToList();

        return ComputeCore(shelfItems, sessionItems, catalog, timeProvider);
    }

    private static ShelfStatus MapStatus(GameStatus status) => status switch
    {
        GameStatus.WantToPlay => ShelfStatus.QueroJogar,
        GameStatus.Playing => ShelfStatus.JogandoAgora,
        GameStatus.Completed => ShelfStatus.Finalizados,
        GameStatus.Dropped => ShelfStatus.Abandonados,
        GameStatus.Paused => ShelfStatus.Pausados,
        _ => ShelfStatus.QueroJogar
    };

    private static AnalyticsDto ComputeCore(
        IReadOnlyList<AnalyticsShelfItem> shelf,
        IReadOnlyList<AnalyticsSessionItem> allLogs,
        IReadOnlyList<Game> catalog,
        TimeProvider timeProvider)
    {
        var today = DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime);
        var yesterday = today.AddDays(-1);

        var counts = new Dictionary<string, int>
        {
            ["jogando-agora"] = shelf.Count(e => e.Status == ShelfStatus.JogandoAgora),
            ["pausados"] = shelf.Count(e => e.Status == ShelfStatus.Pausados),
            ["quero-jogar"] = shelf.Count(e => e.Status == ShelfStatus.QueroJogar),
            ["finalizados"] = shelf.Count(e => e.Status == ShelfStatus.Finalizados),
            ["abandonados"] = shelf.Count(e => e.Status == ShelfStatus.Abandonados)
        };

        var totalGames = shelf.Count;
        var timedLogs = allLogs.Where(x => x.MinutesPlayed is > 0).ToList();
        var totalMinutes = timedLogs.Sum(x => x.MinutesPlayed ?? 0);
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

        var minutesByGame = allLogs
            .GroupBy(x => x.GameId)
            .ToDictionary(g => g.Key, g => g.Sum(x => x.MinutesPlayed ?? 0));

        var genreDistribution = BuildGenreDistribution(shelf, minutesByGame, totalMinutes);
        var platformDistribution = BuildPlatformDistribution(shelf, minutesByGame, totalMinutes);
        var dominantGenre = genreDistribution.FirstOrDefault()?.Name;

        var sessionRhythm = BuildSessionRhythm(timedLogs, today, yesterday);
        var recentSessions = allLogs
            .OrderByDescending(x => x.SessionDate)
            .ThenByDescending(x => x.SortTimestamp)
            .ThenByDescending(x => x.Id)
            .Take(30)
            .Select(x => new RecentSessionDto(
                x.Id,
                x.ShelfEntryId,
                x.GameTitle,
                x.Platform,
                x.PercentageReached,
                x.MinutesPlayed,
                x.Note,
                x.SessionDate))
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
        IReadOnlyList<AnalyticsSessionItem> allLogs)
    {
        var dayLogs = allLogs.Where(x => x.SessionDate == date).ToList();
        var minutes = dayLogs.Sum(x => x.MinutesPlayed ?? 0);
        var titles = dayLogs
            .Select(x => x.GameTitle)
            .Where(t => !string.IsNullOrWhiteSpace(t))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        return new DaySummaryDto(date, minutes, titles);
    }

    private static List<DistributionItemDto> BuildGenreDistribution(
        IReadOnlyList<AnalyticsShelfItem> shelf,
        Dictionary<Guid, int> minutesByGame,
        int totalMinutes)
    {
        var buckets = new Dictionary<string, (int Games, int Minutes)>(StringComparer.OrdinalIgnoreCase);
        foreach (var entry in shelf)
        {
            minutesByGame.TryGetValue(entry.GameId, out var entryMinutes);
            buckets.TryGetValue(entry.PrimaryGenre, out var acc);
            buckets[entry.PrimaryGenre] = (acc.Games + 1, acc.Minutes + entryMinutes);
        }

        return FinalizeDistribution(buckets, shelf.Count, totalMinutes);
    }

    private static List<DistributionItemDto> BuildPlatformDistribution(
        IReadOnlyList<AnalyticsShelfItem> shelf,
        Dictionary<Guid, int> minutesByGame,
        int totalMinutes)
    {
        var buckets = new Dictionary<string, (int Games, int Minutes)>(StringComparer.OrdinalIgnoreCase);
        foreach (var entry in shelf)
        {
            minutesByGame.TryGetValue(entry.GameId, out var entryMinutes);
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
        List<AnalyticsSessionItem> timedLogs,
        DateOnly today,
        DateOnly yesterday)
    {
        var grouped = timedLogs
            .GroupBy(x => x.SessionDate)
            .Select(g => new { Date = g.Key, Minutes = g.Sum(x => x.MinutesPlayed ?? 0) })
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
        IReadOnlyList<AnalyticsShelfItem> shelf,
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
            .Select(e => e.Title)
            .Where(t => !string.IsNullOrWhiteSpace(t))
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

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
