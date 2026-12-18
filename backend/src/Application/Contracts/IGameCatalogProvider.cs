namespace Application.Contracts;

public sealed record CatalogGameDto(
    int IgdbId,
    string Title,
    string Slug,
    string? CoverUrl,
    int? ReleaseYear,
    IReadOnlyList<string>? Genres = null,
    IReadOnlyList<string>? Platforms = null,
    int? TimeToBeatHastilyMinutes = null,
    int? TimeToBeatNormallyMinutes = null,
    int? TimeToBeatCompletelyMinutes = null,
    string? Summary = null,
    string? Developer = null,
    IReadOnlyList<string>? Themes = null,
    IReadOnlyList<string>? GameModes = null,
    int? MainStoryMinutes = null,
    int? ExplorerMinutes = null,
    int? CompletionistMinutes = null,
    string? DurationSource = null,
    IReadOnlyList<CampaignRunDto>? Runs = null,
    IReadOnlyList<string>? RegisteredPlatforms = null,
    Guid? UserGameId = null,
    int? VersionParentId = null,
    int? GameType = null,
    string? FranchiseSlug = null,
    string? FranchiseName = null,
    DateTimeOffset? FirstReleaseDate = null,
    bool IsUnreleased = false,
    int? CriticRating = null,
    string? CollectionName = null);

public sealed record GenreDiscoverySectionDto(
    string Slug,
    string Name,
    string Tagline,
    IReadOnlyList<CatalogGameDto> Games);

public interface IGameCatalogProvider
{
    bool SupportsAggregatedPlatforms => true;
    Task<IReadOnlyList<CatalogGameDto>> SearchAsync(string query, CancellationToken ct);
    Task<IReadOnlyList<GenreDiscoverySectionDto>> DiscoverByGenreAsync(CancellationToken ct);
    Task<IReadOnlyList<CatalogGameDto>> GetByIdsAsync(IEnumerable<int> igdbIds, CancellationToken ct);
}
