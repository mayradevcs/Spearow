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
    string? Developer = null);

public sealed record GenreDiscoverySectionDto(
    string Slug,
    string Name,
    string Tagline,
    IReadOnlyList<CatalogGameDto> Games);

public interface IGameCatalogProvider
{
    Task<IReadOnlyList<CatalogGameDto>> SearchAsync(string query, CancellationToken ct);
    Task<IReadOnlyList<GenreDiscoverySectionDto>> DiscoverByGenreAsync(CancellationToken ct);
}
