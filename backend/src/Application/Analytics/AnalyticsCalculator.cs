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

    public sealed record AnalyticsUserGameProjection(
        Guid UserGameId,
        Guid GameId,
        string Title,
        string Platform,
        string? PlayedPlatform,
        IReadOnlyList<string> Genres,
        GameStatus Status);

    public sealed record AnalyticsSessionProjection(
        Guid Id,
        Guid GameId,
        int DurationMinutes,
        string? CheckpointNote,
        DateTimeOffset PlayedAt);

    public sealed record AnalyticsCatalogGameProjection(
        Guid Id,
        string Title,
        string? CoverUrl,
        int ReleaseYear,
        IReadOnlyList<string> Genres,
        IReadOnlyList<string> OfficialPlatforms);

    public static AnalyticsDto ComputeFromUserGames(
        IReadOnlyList<(UserGame UserGame, Game Game)> userGames,
        IReadOnlyList<GameSession> sessions,
        IReadOnlyList<Game> catalog,
        TimeProvider timeProvider)
    {
        var projectedUserGames = userGames
            .Select(x => new AnalyticsUserGameProjection(
                x.UserGame.Id,
                x.Game.Id,
                x.Game.Title,
                x.UserGame.Platform,
                x.UserGame.PlayedPlatform,
                x.Game.Genres,
                x.UserGame.Status))
            .ToList();

        var projectedSessions = sessions
            .Select(s => new AnalyticsSessionProjection(
                s.Id,
                s.GameId,
                s.DurationMinutes,
                s.CheckpointNote,
                s.PlayedAt))
            .ToList();

        var projectedCatalog = catalog
            .Select(g => new AnalyticsCatalogGameProjection(
                g.Id,
                g.Title,
                g.CoverUrl,
                g.ReleaseYear,
                g.Genres,
                g.OfficialPlatforms))
            .ToList();

        return ComputeFromProjections(projectedUserGames, projectedSessions, projectedCatalog, timeProvider);
    }

    public static AnalyticsDto ComputeFromProjections(
        IReadOnlyList<AnalyticsUserGameProjection> userGames,
        IReadOnlyList<AnalyticsSessionProjection> sessions,
        IReadOnlyList<AnalyticsCatalogGameProjection> catalog,
        TimeProvider timeProvider)
    {
        var byGameId = userGames.ToDictionary(x => x.GameId, x => x);
        var catalogById = catalog.ToDictionary(g => g.Id, g => g);

        var shelfItems = userGames
            .Select(x => new AnalyticsShelfItem(
                x.UserGameId,
                x.GameId,
                x.Title,
                x.PlayedPlatform ?? x.Platform,
                x.Genres.FirstOrDefault() ?? "Outros",
                MapStatus(x.Status),
                0))
            .ToList();

        var sessionItems = sessions
            .Select(s =>
            {
                byGameId.TryGetValue(s.GameId, out var matched);
                catalogById.TryGetValue(s.GameId, out var catalogGame);
                var gameTitle = matched?.Title ?? catalogGame?.Title ?? string.Empty;
                var platform = matched?.PlayedPlatform
                    ?? matched?.Platform
                    ?? catalogGame?.OfficialPlatforms.FirstOrDefault()
                    ?? "PC";

                return new AnalyticsSessionItem(
                    s.Id,
                    matched?.UserGameId ?? s.GameId,
                    s.GameId,
                    gameTitle,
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
        IReadOnlyList<AnalyticsCatalogGameProjection> catalog,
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

        var genreDistribution = BuildStatusDistribution(shelf, minutesByGame, e => e.PrimaryGenre);
        var platformDistribution = BuildStatusDistribution(shelf, minutesByGame, e => e.Platform);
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

    private static List<DistributionItemDto> BuildStatusDistribution(
        IReadOnlyList<AnalyticsShelfItem> shelf,
        Dictionary<Guid, int> minutesByGame,
        Func<AnalyticsShelfItem, string> keySelector)
    {
        var eligible = shelf
            .Where(e => e.Status is ShelfStatus.JogandoAgora or ShelfStatus.Finalizados)
            .ToList();

        if (eligible.Count == 0)
        {
            return [];
        }

        var buckets = new Dictionary<string, (int Games, int Minutes)>(StringComparer.OrdinalIgnoreCase);
        foreach (var entry in eligible)
        {
            var key = keySelector(entry);
            minutesByGame.TryGetValue(entry.GameId, out var entryMinutes);
            buckets.TryGetValue(key, out var acc);
            buckets[key] = (acc.Games + 1, acc.Minutes + entryMinutes);
        }

        var totalGames = eligible.Count;
        return buckets
            .Select(kvp =>
            {
                var share = (int)Math.Round((kvp.Value.Games * 100.0) / totalGames);
                return new DistributionItemDto(kvp.Key, kvp.Value.Games, kvp.Value.Minutes, share);
            })
            .OrderByDescending(x => x.GameCount)
            .ThenByDescending(x => x.TotalMinutes)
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
        IReadOnlyList<AnalyticsCatalogGameProjection> catalog,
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

        return null;
    }

    private static int GenreAffinity(string a, string b)
    {
        if (string.Equals(a, b, StringComparison.OrdinalIgnoreCase)) return 100;
        if (ActionRpgFamily.Contains(a) && ActionRpgFamily.Contains(b)) return 75;
        if (PlatformerFamily.Contains(a) && PlatformerFamily.Contains(b)) return 75;
        return 25;
    }
}
