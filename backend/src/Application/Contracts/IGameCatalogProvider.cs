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
    string? CollectionName = null,
    string? BannerUrl = null,
    bool IsMultiplayerOnly = false,
    int? OriginalIgdbId = null);

public sealed record GenreDiscoverySectionDto(
    string Slug,
    string Name,
    string Tagline,
    IReadOnlyList<CatalogGameDto> Games);

public sealed record CatalogRelatedDlc(int IgdbId, string Name, string? CoverUrl, int? ReleaseYear, bool IsStandalone);

public sealed record CatalogGameDlc(long ParentIgdbId, CatalogRelatedDlc Dlc);

public sealed record CatalogRelations(
    string Title,
    int? GameType,
    int? OriginalIgdbId,
    string? OriginalTitle,
    IReadOnlyList<CatalogRelatedDlc> Dlcs);

public interface IGameCatalogProvider
{
    Task<CatalogRelations?> GetRelationsAsync(long igdbId, CancellationToken ct) =>
        Task.FromResult<CatalogRelations?>(null);

    Task<IReadOnlyList<CatalogGameDlc>> GetDlcsAsync(IReadOnlyCollection<int> gameIds, CancellationToken ct) =>
        Task.FromResult<IReadOnlyList<CatalogGameDlc>>([]);

    bool SupportsAggregatedPlatforms => true;
    Task<IReadOnlyList<CatalogGameDto>> SearchAsync(string query, CancellationToken ct);
    Task<IReadOnlyList<GenreDiscoverySectionDto>> DiscoverByGenreAsync(CancellationToken ct);
    Task<IReadOnlyList<CatalogGameDto>> GetByIdsAsync(IEnumerable<int> igdbIds, CancellationToken ct);

    Task<IReadOnlyList<CatalogGameDto>> GetUpcomingAsync(CancellationToken ct) =>
        Task.FromResult<IReadOnlyList<CatalogGameDto>>([]);

    Task<IReadOnlyList<CatalogGameDto>> GetTrendingAsync(CancellationToken ct) =>
        Task.FromResult<IReadOnlyList<CatalogGameDto>>([]);
}
