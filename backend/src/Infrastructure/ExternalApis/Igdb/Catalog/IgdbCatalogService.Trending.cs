using System.Text.Json.Serialization;
using Application.Contracts;
using Microsoft.Extensions.Caching.Memory;

namespace Infrastructure.ExternalApis.Igdb;

public sealed partial class IgdbCatalogService
{
    private const string TrendingCacheKey = "igdb:trending:v1";
    /// <summary>PopScore "Playing" da IGDB.</summary>
    private const int PlayingPopularityType = 3;
    private const int TrendingWindowDays = 90;
    private const int TrendingCount = 4;

    private sealed record PopularityPayload([property: JsonPropertyName("game_id")] int GameId);

    public async Task<IReadOnlyList<CatalogGameDto>> GetTrendingAsync(CancellationToken ct)
    {
        if (cache.TryGetValue(TrendingCacheKey, out IReadOnlyList<CatalogGameDto>? cached) && cached is not null)
        {
            return cached;
        }

        var token = await GetAccessTokenAsync(ct);
        var popular = await PostIgdbAsync<List<PopularityPayload>>(
            "popularity_primitives",
            $"fields game_id;\nwhere popularity_type = {PlayingPopularityType};\nsort value desc;\nlimit 500;",
            token,
            ct) ?? [];
        var ranked = popular.Select(p => p.GameId).Where(id => id > 0).Distinct().ToList();
        if (ranked.Count == 0)
        {
            return [];
        }

        var now = _timeProvider.GetUtcNow();
        var body =
            $"fields {GameFields};\n" +
            $"where id = ({string.Join(',', ranked)}) & first_release_date > {now.AddDays(-TrendingWindowDays).ToUnixTimeSeconds()}" +
            $" & first_release_date <= {now.ToUnixTimeSeconds()} & version_parent = null & game_type = (0, 2, 4, 8, 9, 10) & cover != null;\n" +
            "limit 500;";
        var items = await PostIgdbAsync<List<IgdbGamePayload>>("games", body, token, ct) ?? [];
        var byId = items.Where(IsCatalogEligiblePayload).DistinctBy(i => i.Id).ToDictionary(i => i.Id);

        IReadOnlyList<CatalogGameDto> results = ranked
            .Where(byId.ContainsKey)
            .Select(id => MapGamePayload(byId[id], now, null))
            .Take(TrendingCount)
            .ToList();

        if (results.Count > 0)
        {
            cache.Set(TrendingCacheKey, results, new MemoryCacheEntryOptions { AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(6), Size = 1 });
        }

        return results;
    }
}
