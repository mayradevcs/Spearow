namespace Application.DTOs;

public sealed record CatalogListItemDto(
    Guid Id,
    long IgdbId,
    string Title,
    string CoverUrl,
    int ReleaseYear,
    IReadOnlyList<string> Genres,
    IReadOnlyList<string> OfficialPlatforms,
    IReadOnlyList<string> AvailableShelfPlatforms,
    int? MainStoryMinutes = null,
    int? ExplorerMinutes = null,
    int? CompletionistMinutes = null,
    string? DurationSource = null,
    DateTimeOffset? FirstReleaseDate = null,
    bool IsUnreleased = false);
