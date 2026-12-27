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

/// <summary>Uma DLC ou expansão que o catálogo liga a um jogo.</summary>
public sealed record CatalogRelatedDlc(int IgdbId, string Name, string? CoverUrl, int? ReleaseYear, bool IsStandalone);

public sealed record CatalogRelations(
    string Title,
    int? GameType,
    int? OriginalIgdbId,
    string? OriginalTitle,
    IReadOnlyList<CatalogRelatedDlc> Dlcs);

public interface IGameCatalogProvider
{
    /// <summary>Original e DLCs de um jogo, para a moderação. Catálogo sem essa informação não devolve nada.</summary>
    Task<CatalogRelations?> GetRelationsAsync(long igdbId, CancellationToken ct) =>
        Task.FromResult<CatalogRelations?>(null);

    bool SupportsAggregatedPlatforms => true;
    Task<IReadOnlyList<CatalogGameDto>> SearchAsync(string query, CancellationToken ct);
    Task<IReadOnlyList<GenreDiscoverySectionDto>> DiscoverByGenreAsync(CancellationToken ct);
    Task<IReadOnlyList<CatalogGameDto>> GetByIdsAsync(IEnumerable<int> igdbIds, CancellationToken ct);

    /// <summary>Lançamentos aguardados dos próximos 6 meses, em ordem de data. Catálogo sem essa informação não devolve nada.</summary>
    Task<IReadOnlyList<CatalogGameDto>> GetUpcomingAsync(CancellationToken ct) =>
        Task.FromResult<IReadOnlyList<CatalogGameDto>>([]);

    /// <summary>Lançados há pouco que mais gente está jogando, do mais jogado ao menos. Sem essa informação, nada.</summary>
    Task<IReadOnlyList<CatalogGameDto>> GetTrendingAsync(CancellationToken ct) =>
        Task.FromResult<IReadOnlyList<CatalogGameDto>>([]);
}
