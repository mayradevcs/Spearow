using Domain.Enums;

namespace Domain.Services;

public sealed record ArchetypeRunInput(
    string Platform,
    GameStatus Status,
    CompletionTier CompletionTier,
    int? CompletedYear,
    bool IsReplay,
    DateTimeOffset? CompletedAtUtc = null);

public sealed record ArchetypeGameInput(
    Guid GameId,
    string Slug,
    GameStatus CurrentStatus,
    int ReleaseYear,
    IReadOnlyList<string>? Genres,
    IReadOnlyList<string>? Themes,
    int? MainStoryMinutes,
    IReadOnlyList<ArchetypeRunInput>? Runs,
    int SessionCount = 0,
    DateTimeOffset? LastSessionAtUtc = null,
    IReadOnlyList<string>? Keywords = null,
    string? Franchise = null,
    string? Title = null,
    string? CoverUrl = null,
    string? Platform = null);

public sealed record ArchetypeProfileInput(
    IReadOnlyList<ArchetypeGameInput> FavoriteGames,
    string? FavoriteFranchise,
    IReadOnlyList<string> Platforms);

public sealed record PlayerArchetypeExampleGame(
    Guid GameId,
    string Title,
    string? CoverUrl,
    string Status,
    IReadOnlyList<string>? Genres = null);

public sealed record PlayerArchetypeTag(
    string Code,
    string Label,
    string Rarity,
    string RarityLabel,
    double Score,
    string Reason,
    IReadOnlyList<PlayerArchetypeExampleGame>? ExampleGames = null);

public sealed record PlayerArchetypeSummary(
    PlayerArchetypeTag? Primary,
    IReadOnlyList<PlayerArchetypeTag> Secondary,
    bool IsCalibrating,
    int CompletedRunsCount,
    int MinimumCompletedRunsRequired);