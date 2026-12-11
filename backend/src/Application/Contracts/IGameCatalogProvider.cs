namespace Application.Contracts;

public sealed record CatalogGameDto(
    int IgdbId,
    string Title,
    string Slug,
    string? CoverUrl,
    int? ReleaseYear);

public interface IGameCatalogProvider
{
    Task<IReadOnlyList<CatalogGameDto>> SearchAsync(string query, CancellationToken ct);
}
