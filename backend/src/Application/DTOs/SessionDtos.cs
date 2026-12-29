namespace Application.DTOs;

public sealed record DistributionItemDto(
    string Name,
    int GameCount,
    int TotalMinutes,
    int SharePct);

public sealed record DailyRhythmBarDto(
    DateOnly Date,
    string Label,
    int TotalMinutes,
    int HeightPct);

public sealed record DaySummaryDto(
    DateOnly Date,
    int TotalMinutes,
    IReadOnlyList<string> GameTitles);

public sealed record RecentSessionDto(
    Guid Id,
    Guid ShelfEntryId,
    string GameTitle,
    string Platform,
    int? MinutesPlayed,
    string? Note,
    DateOnly SessionDate,
    string? DlcName = null,
    string? DlcCoverUrl = null);

public sealed record RecommendationDto(
    Guid? GameId,
    string Title,
    string? CoverUrl,
    int ReleaseYear,
    string Genre,
    string Justification,
    bool IsFromCatalog,
    IReadOnlyList<string> TopGenres);

public sealed record AnalyticsDto(
    DateOnly TodayDate,
    IReadOnlyDictionary<string, int> CountsByStatus,
    int TotalGames,
    int TotalMinutes,
    int TotalSessions,
    int AverageMinutesPerSession,
    int CompletionRatePct,
    string? DominantGenre,
    DaySummaryDto TodaySummary,
    DaySummaryDto YesterdaySummary,
    IReadOnlyList<DistributionItemDto> GenreDistribution,
    IReadOnlyList<DistributionItemDto> PlatformDistribution,
    IReadOnlyList<DailyRhythmBarDto> SessionRhythm,
    IReadOnlyList<int> SessionsByWeekday,
    IReadOnlyList<RecentSessionDto> RecentSessions,
    RecommendationDto? Recommendation);
