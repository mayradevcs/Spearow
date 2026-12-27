using System.Collections.Concurrent;
using System.Text.Json;
using Application.Contracts;
using Infrastructure.ExternalApis;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;

namespace Api.Tests;

/// <summary>
/// Faz o papel da IGDB para IDs inventados pelos testes: "conhece" o jogo descrito na requisição,
/// como o catálogo real conheceria o jogo que a busca devolveu ao app. Testes sobre o que o
/// catálogo não sabe registram o próprio <see cref="IGameCatalogProvider"/> por cima deste.
/// </summary>
internal sealed class SimulatedCatalog : IGameCatalogProvider, IStartupFilter
{
    private readonly StubGameCatalogProvider _stub = new();
    private readonly ConcurrentDictionary<int, CatalogGameDto> _known = new();

    public bool SupportsAggregatedPlatforms => false;

    public Task<IReadOnlyList<CatalogGameDto>> SearchAsync(string query, CancellationToken ct) =>
        _stub.SearchAsync(query, ct);

    public Task<IReadOnlyList<GenreDiscoverySectionDto>> DiscoverByGenreAsync(CancellationToken ct) =>
        _stub.DiscoverByGenreAsync(ct);

    public async Task<IReadOnlyList<CatalogGameDto>> GetByIdsAsync(IEnumerable<int> igdbIds, CancellationToken ct)
    {
        var ids = igdbIds.ToList();
        var matches = (await _stub.GetByIdsAsync(ids, ct)).ToList();
        foreach (var id in ids.Except(matches.Select(m => m.IgdbId)))
        {
            if (_known.TryGetValue(id, out var game))
            {
                matches.Add(game);
            }
        }

        return matches;
    }

    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Use(async (context, nextMiddleware) =>
        {
            if (HttpMethods.IsPost(context.Request.Method) && context.Request.HasJsonContentType())
            {
                context.Request.EnableBuffering();
                using var body = await JsonDocument.ParseAsync(context.Request.Body);
                Learn(body.RootElement);
                context.Request.Body.Position = 0;
            }

            await nextMiddleware();
        });
        next(app);
    };

    private void Learn(JsonElement element)
    {
        if (element.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in element.EnumerateArray())
            {
                Learn(item);
            }

            return;
        }

        if (element.ValueKind != JsonValueKind.Object)
        {
            return;
        }

        if (element.TryGetProperty("igdbId", out var id) && id.ValueKind == JsonValueKind.Number &&
            element.TryGetProperty("title", out var title) && title.ValueKind == JsonValueKind.String)
        {
            var seed = element.Deserialize<Seed>(JsonSerializerOptions.Web)!;
            if (seed.IgdbId > 0 && !string.IsNullOrWhiteSpace(seed.Title))
            {
                _known.TryAdd(seed.IgdbId, new CatalogGameDto(
                    seed.IgdbId,
                    seed.Title,
                    seed.Slug ?? seed.Title,
                    seed.CoverUrl,
                    seed.ReleaseYear,
                    seed.Genres,
                    seed.OfficialPlatforms ?? seed.Platforms,
                    seed.TimeToBeatHastilyMinutes,
                    seed.TimeToBeatNormallyMinutes,
                    seed.TimeToBeatCompletelyMinutes,
                    seed.Summary,
                    seed.Developer,
                    seed.Themes,
                    FranchiseSlug: seed.FranchiseSlug,
                    FranchiseName: seed.FranchiseName,
                    FirstReleaseDate: seed.FirstReleaseDate));
            }
        }

        foreach (var property in element.EnumerateObject())
        {
            Learn(property.Value);
        }
    }

    private sealed record Seed(
        int IgdbId,
        string? Title,
        string? Slug,
        string? CoverUrl,
        int? ReleaseYear,
        IReadOnlyList<string>? Genres,
        IReadOnlyList<string>? OfficialPlatforms,
        IReadOnlyList<string>? Platforms,
        int? TimeToBeatHastilyMinutes,
        int? TimeToBeatNormallyMinutes,
        int? TimeToBeatCompletelyMinutes,
        string? Summary,
        string? Developer,
        IReadOnlyList<string>? Themes,
        string? FranchiseSlug,
        string? FranchiseName,
        DateTimeOffset? FirstReleaseDate);
}
