using System.Text;
using Application.Contracts;
using Domain.Services;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Infrastructure.ExternalApis.Igdb;

public sealed partial class IgdbCatalogService(
    HttpClient httpClient,
    IMemoryCache cache,
    IOptions<IgdbOptions> options,
    TimeProvider? timeProvider = null,
    ILogger<IgdbCatalogService>? logger = null) : IGameCatalogProvider
{
    private const string SearchCacheKeyPrefix = "igdb:search:v16:";
    private const string DiscoverCacheKey = "igdb:discover:by_genre:v12";
    private const string ByIdCacheKeyPrefix = "igdb:by_id:v8:";
    public const string PlatformSyncCooldownPrefix = "igdb:platform_sync:v1:";
    public static readonly TimeSpan SearchCacheDuration = TimeSpan.FromMinutes(20);

    private const string SearchGameFields =
        "id, name, slug, summary, first_release_date, aggregated_rating, cover.image_id, genres.name, platforms.id, platforms.abbreviation, platforms.name, themes.name, involved_companies.company.name, involved_companies.developer, franchises.slug, franchises.name, franchise.slug, franchise.name, collections.slug, collections.name, collection.slug, collection.name, version_parent, game_type";

    private const string GameFields =
        "id, name, slug, summary, first_release_date, aggregated_rating, cover.image_id, genres.name, platforms.id, platforms.abbreviation, platforms.name, themes.name, involved_companies.company.name, involved_companies.developer, franchises.slug, franchises.name, franchise.slug, franchise.name, collections.slug, collections.name, collection.slug, collection.name, version_parent, game_type";

    private static readonly (string Slug, string Name, string Tagline, int GenreId)[] DiscoveryGenres =
    [
        ("rpg", "RPG", "Mundos vastos, progressão profunda e histórias inesquecíveis", 12),
        ("aventura", "Aventura", "Exploração narrativa, jornadas épicas e atmosferas marcantes", 31),
        ("acao-combate", "Ação & Combate", "Combate visceral, chefes memoráveis e adrenalina pura", 25),
        ("shooter", "Shooter", "Campanhas cinematográficas de tiro em primeira e terceira pessoa", 5),
        ("indie", "Indie", "Pérolas autorais com direção de arte e mecânicas criativas", 32),
        ("plataforma", "Plataforma", "Precisão, level design brilhante e clássicos modernos", 8)
    ];

    private readonly IgdbOptions _options = options.Value;
    private readonly TimeProvider _timeProvider = timeProvider ?? TimeProvider.System;

    public async Task<IReadOnlyList<CatalogGameDto>> SearchAsync(string query, CancellationToken ct)
    {
        var parsed = IgdbSearchQueryParser.Parse(query);
        if (string.IsNullOrWhiteSpace(parsed.RawTerm))
        {
            return [];
        }

        var normalizedQuery = parsed.RawTerm.ToLowerInvariant();
        var cacheKey = $"{SearchCacheKeyPrefix}{normalizedQuery}";
        if (cache.TryGetValue(cacheKey, out IReadOnlyList<CatalogGameDto>? cached) && cached is not null)
        {
            return cached;
        }

        var token = await GetAccessTokenAsync(ct);
        var sanitizedQuery = SanitizeApicalypseQuery(parsed.CleanedTerm);

        var body =
            $"search \"{sanitizedQuery}\";\n" +
            $"fields {SearchGameFields};\n" +
            "where version_parent = null & game_type = (0, 8) & cover != null;\n" +
            "limit 30;";

        var items = await PostIgdbAsync<List<IgdbGamePayload>>("games", body, token, ct) ?? [];
        var validItems = items
            .Where(IsCatalogEligiblePayload)
            .ToList();

        var nowUtc = _timeProvider.GetUtcNow();
        List<CatalogGameDto> mappedResults;

        if (validItems.Count > 0)
        {
            var baseIds = validItems
                .Select(i => i.Id)
                .Where(id => id > 0)
                .Distinct()
                .ToList();

            var childPlatforms = await FetchChildPlatformsByBaseIdsAsync(baseIds, token, ct);
            mappedResults = DeduplicateSearchResults(
                validItems.Select(item => MapGamePayload(
                    item,
                    nowUtc,
                    childPlatforms.GetValueOrDefault(item.Id))));
        }
        else if (parsed.HasRemasterIntent)
        {
            mappedResults = await ResolveBaseGamesFromRemasterQueryAsync(parsed.RawTerm, token, ct);
        }
        else
        {
            mappedResults = [];
        }

        if (parsed.HasRemakeIntent && mappedResults.Count > 1)
        {
            mappedResults = PrioritizeRemakeResults(mappedResults);
        }

        IReadOnlyList<CatalogGameDto> results = mappedResults;
        cache.Set(
            cacheKey,
            results,
            new MemoryCacheEntryOptions { AbsoluteExpirationRelativeToNow = SearchCacheDuration });
        return results;
    }

    public async Task<IReadOnlyList<GenreDiscoverySectionDto>> DiscoverByGenreAsync(CancellationToken ct)
    {
        if (cache.TryGetValue(DiscoverCacheKey, out IReadOnlyList<GenreDiscoverySectionDto>? cached) && cached is not null)
        {
            return cached;
        }

        var token = await GetAccessTokenAsync(ct);

        var sb = new StringBuilder();
        foreach (var genre in DiscoveryGenres)
        {
            sb.AppendLine($"query games \"{genre.Slug}\" {{");
            sb.AppendLine($"  fields {GameFields};");
            sb.AppendLine($"  where version_parent = null & game_type = (0, 8) & cover != null & genres = ({genre.GenreId}) & game_modes = (1) & total_rating_count >= 120;");
            sb.AppendLine("  sort total_rating_count desc;");
            sb.AppendLine("  limit 10;");
            sb.AppendLine("};");
        }

        var multiResults = await PostIgdbAsync<List<IgdbMultiQueryResult>>(
            "multiquery",
            sb.ToString(),
            token,
            ct) ?? [];

        var bySlug = multiResults
            .Where(r => !string.IsNullOrWhiteSpace(r.Name))
            .DistinctBy(r => r.Name, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(
                r => r.Name!,
                r => (r.Result ?? [])
                    .Where(IsCatalogEligiblePayload)
                    .ToList(),
                StringComparer.OrdinalIgnoreCase);

        var baseIds = bySlug.Values
            .SelectMany(list => list)
            .Select(item => item.Id)
            .Where(id => id > 0)
            .Distinct()
            .ToList();

        var childPlatforms = await FetchChildPlatformsByBaseIdsAsync(baseIds, token, ct);

        var nowUtc = _timeProvider.GetUtcNow();
        var sections = new List<GenreDiscoverySectionDto>();
        foreach (var genre in DiscoveryGenres)
        {
            if (!bySlug.TryGetValue(genre.Slug, out var rawGames) || rawGames.Count == 0)
            {
                continue;
            }

            var mappedGames = rawGames
                .Select(item => MapGamePayload(item, nowUtc, childPlatforms.GetValueOrDefault(item.Id)))
                .ToList();

            sections.Add(new GenreDiscoverySectionDto(
                genre.Slug,
                genre.Name,
                genre.Tagline,
                mappedGames));
        }

        if (sections.Count > 0)
        {
            cache.Set(DiscoverCacheKey, (IReadOnlyList<GenreDiscoverySectionDto>)sections, TimeSpan.FromHours(4));
        }

        return sections;
    }

    public async Task<IReadOnlyList<CatalogGameDto>> GetByIdsAsync(
        IEnumerable<int> igdbIds,
        CancellationToken ct)
    {
        var distinctIds = igdbIds
            .Where(id => id > 0)
            .Distinct()
            .ToList();

        if (distinctIds.Count == 0)
        {
            return [];
        }

        var resultsById = new Dictionary<int, CatalogGameDto>();
        var missingIds = new List<int>();

        foreach (var id in distinctIds)
        {
            if (cache.TryGetValue($"{ByIdCacheKeyPrefix}{id}", out CatalogGameDto? cached) && cached is not null)
            {
                resultsById[id] = cached;
            }
            else
            {
                missingIds.Add(id);
            }
        }

        if (missingIds.Count > 0)
        {
            var token = await GetAccessTokenAsync(ct);

            foreach (var chunk in missingIds.Chunk(50))
            {
                var idList = string.Join(',', chunk);
                var body =
                    $"fields {GameFields};\n" +
                    $"where id = ({idList});\n" +
                    $"limit {chunk.Length};";

                var items = await PostIgdbAsync<List<IgdbGamePayload>>("games", body, token, ct) ?? [];
                var validItems = items
                    .Where(i => i.Id > 0 && !string.IsNullOrWhiteSpace(i.Name) && !string.IsNullOrWhiteSpace(i.Slug))
                    .ToList();

                var eligibleBaseIds = validItems
                    .Where(i => i.VersionParent is null &&
                                (!i.GameType.HasValue || GameEditionFilter.IsAllowedIgdbGameType(i.GameType.Value)))
                    .Select(i => i.Id)
                    .Distinct()
                    .ToList();

                var childPlatforms = await FetchChildPlatformsByBaseIdsAsync(eligibleBaseIds, token, ct);

                var nowUtc = _timeProvider.GetUtcNow();
                foreach (var item in validItems)
                {
                    var mapped = MapGamePayload(item, nowUtc, childPlatforms.GetValueOrDefault(item.Id));
                    resultsById[item.Id] = mapped;
                    cache.Set($"{ByIdCacheKeyPrefix}{item.Id}", mapped, TimeSpan.FromHours(6));
                }
            }
        }

        return distinctIds
            .Where(resultsById.ContainsKey)
            .Select(id => resultsById[id])
            .ToList();
    }

}
