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
    private const string SearchCacheKeyPrefix = "igdb:search:v20:";
    private const string DiscoverCacheKey = "igdb:discover:by_genre:v16";
    private const string ByIdCacheKeyPrefix = "igdb:by_id:v9:";
    private const string UpcomingCacheKey = "igdb:upcoming:v7";
    private const int SearchCandidateLimit = 500;
    private const int SearchResultLimit = 60;
    private const int UpcomingWindowMonths = 6;
    private const int BigSeriesRatingCount = 300;
    private const int BigSeriesMinHypes = 20;
    private const int BigStudioRatingCount = 500;
    private const int BigStudioMinHypes = 50;
    private const int UpcomingSureHypes = 150;
    private const int ExactDayDateFormat = 0;
    public const string PlatformSyncCooldownPrefix = "igdb:platform_sync:v1:";
    public static readonly TimeSpan SearchCacheDuration = TimeSpan.FromMinutes(20);

    private const string SearchGameFields =
        "id, name, slug, summary, first_release_date, cover.image_id, genres.name, platforms.id, platforms.abbreviation, platforms.name, themes.name, involved_companies.company.name, involved_companies.developer, franchises.slug, franchises.name, franchise.slug, franchise.name, collections.slug, collections.name, collection.slug, collection.name, version_parent, parent_game, game_type, game_status, game_modes, artworks.image_id, artworks.width, artworks.height, artworks.artwork_type, screenshots.image_id";

    private const string GameFields =
        "id, name, slug, summary, first_release_date, cover.image_id, genres.name, platforms.id, platforms.abbreviation, platforms.name, themes.name, involved_companies.company.name, involved_companies.developer, franchises.slug, franchises.name, franchise.slug, franchise.name, collections.slug, collections.name, collection.slug, collection.name, version_parent, parent_game, game_type, game_status, game_modes, artworks.image_id, artworks.width, artworks.height, artworks.artwork_type, screenshots.image_id";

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
            $"fields {SearchGameFields}, total_rating_count;\n" +
            "where version_parent = null & game_type = (0, 2, 4, 8, 9, 10) & cover != null;\n" +
            $"limit {SearchCandidateLimit};";

        var items = await PostIgdbAsync<List<IgdbGamePayload>>("games", body, token, ct) ?? [];
        // A IGDB responde 500 a "tipo OU id" junto de search: as exceções vêm à parte, só quando o nome bate.
        var exceptionIds = GameEditionFilter.AllowedIdsMatching(parsed.CleanedTerm);
        if (exceptionIds.Count > 0)
        {
            var byId =
                $"fields {SearchGameFields}, total_rating_count;\n" +
                $"where id = ({string.Join(',', exceptionIds)});";
            items.AddRange(await PostIgdbAsync<List<IgdbGamePayload>>("games", byId, token, ct) ?? []);
        }

        // A busca da IGDB não considera popularidade e traz jogos de fãs na frente dos clássicos.
        var validItems = items
            .DistinctBy(item => item.Id)
            .Where(IsCatalogEligiblePayload)
            .OrderByDescending(item => item.TotalRatingCount)
            .Take(SearchResultLimit)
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
            new MemoryCacheEntryOptions { AbsoluteExpirationRelativeToNow = SearchCacheDuration, Size = 1 });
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
            sb.AppendLine($"  where version_parent = null & game_type = (0, 2, 4, 8, 9, 10) & cover != null & genres = ({genre.GenreId}) & game_modes = (1,3) & total_rating_count >= 120;");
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
            cache.Set(DiscoverCacheKey, (IReadOnlyList<GenreDiscoverySectionDto>)sections, new MemoryCacheEntryOptions { AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(4), Size = 1 });
        }

        return sections;
    }

    public async Task<IReadOnlyList<CatalogGameDto>> GetUpcomingAsync(CancellationToken ct)
    {
        if (cache.TryGetValue(UpcomingCacheKey, out IReadOnlyList<CatalogGameDto>? cached) && cached is not null)
        {
            return cached;
        }

        var token = await GetAccessTokenAsync(ct);
        var now = _timeProvider.GetUtcNow();
        var body =
            $"fields {GameFields}, hypes, release_dates.date, release_dates.date_format;\n" +
            $"where first_release_date > {now.ToUnixTimeSeconds()} & first_release_date < {now.AddMonths(UpcomingWindowMonths).ToUnixTimeSeconds()}" +
            $" & hypes >= {BigSeriesMinHypes} & version_parent = null & game_type = (0, 2, 4, 8, 9, 10) & cover != null;\n" +
            "sort hypes desc;\n" +
            "limit 100;";

        var items = await PostIgdbAsync<List<IgdbGamePayload>>("games", body, token, ct) ?? [];
        // Com só o mês ou o trimestre anunciado, o IGDB grava um dia qualquer do período.
        var dated = items
            .Where(IsCatalogEligiblePayload)
            .Where(item => item.ReleaseDates?.Any(r => r.Date == item.FirstReleaseDate && r.DateFormat == ExactDayDateFormat) == true)
            .ToList();
        var known = await GetKnownNamesAsync(dated.Where(item => item.Hypes < UpcomingSureHypes).ToList(), token, ct);

        IReadOnlyList<CatalogGameDto> results = dated
            .Where(item => item.Hypes >= UpcomingSureHypes
                || SeriesKeys(item).Any(known.Series.Contains)
                || (item.Hypes >= BigStudioMinHypes && DeveloperIds(item).Any(known.Studios.Contains)))
            .OrderBy(item => item.FirstReleaseDate)
            .Select(item => MapGamePayload(item, now, null))
            .ToList();

        if (results.Count > 0)
        {
            cache.Set(UpcomingCacheKey, results, new MemoryCacheEntryOptions { AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(6), Size = 1 });
        }

        return results;
    }

    /// <summary>Quais séries e estúdios desses jogos já tiveram um título muito avaliado, numa consulta só.</summary>
    private async Task<(HashSet<(bool IsFranchise, int Id)> Series, HashSet<int> Studios)> GetKnownNamesAsync(
        IReadOnlyList<IgdbGamePayload> games,
        string token,
        CancellationToken ct)
    {
        var series = games.SelectMany(SeriesKeys).Distinct().ToList();
        var franchiseIds = string.Join(',', series.Where(k => k.IsFranchise).Select(k => k.Id));
        var collectionIds = string.Join(',', series.Where(k => !k.IsFranchise).Select(k => k.Id));
        var studioIds = string.Join(',', games.SelectMany(DeveloperIds).Distinct());

        var clauses = new List<string>();
        if (franchiseIds.Length > 0)
        {
            clauses.Add($"franchises = ({franchiseIds}) | franchise = ({franchiseIds})");
        }
        if (collectionIds.Length > 0)
        {
            clauses.Add($"collections = ({collectionIds})");
        }
        if (studioIds.Length > 0)
        {
            clauses.Add($"involved_companies.company = ({studioIds})");
        }
        if (clauses.Count == 0)
        {
            return ([], []);
        }

        var body =
            "fields franchises, franchise, collections, involved_companies.company, involved_companies.developer, total_rating_count;\n" +
            $"where total_rating_count >= {BigSeriesRatingCount} & ({string.Join(" | ", clauses)});\n" +
            "sort total_rating_count desc;\n" +
            "limit 500;";
        var hits = await PostIgdbAsync<List<IgdbKnownGamePayload>>("games", body, token, ct) ?? [];

        var bigSeries = hits
            .SelectMany(hit => (hit.Franchises ?? [])
                .Concat(hit.Franchise is { } main ? [main] : [])
                .Select(id => (IsFranchise: true, Id: id))
                .Concat((hit.Collections ?? []).Select(id => (IsFranchise: false, Id: id))))
            .ToHashSet();
        var bigStudios = hits
            .Where(hit => hit.TotalRatingCount >= BigStudioRatingCount)
            .SelectMany(hit => hit.InvolvedCompanies ?? [])
            .Where(company => company.Developer)
            .Select(company => company.Company)
            .ToHashSet();

        return (bigSeries, bigStudios);
    }

    private static IEnumerable<int> DeveloperIds(IgdbGamePayload item) =>
        (item.InvolvedCompanies ?? [])
            .Where(c => c.Developer == true)
            .Select(c => c.Company?.Id ?? 0)
            .Where(id => id > 0);

    private static IEnumerable<(bool IsFranchise, int Id)> SeriesKeys(IgdbGamePayload item) =>
        (item.Franchises ?? [])
            .Append(item.Franchise)
            .Select(f => (IsFranchise: true, Id: f?.Id ?? 0))
            .Concat((item.Collections ?? []).Select(c => (IsFranchise: false, Id: c.Id ?? 0)))
            .Where(key => key.Id > 0);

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
                    .Where(i => !GameEditionFilter.IsShelvedIgdbStatus(i.GameStatus))
                    .ToList();

                var eligibleBaseIds = validItems
                    .Where(i => i.VersionParent is null &&
                                (!i.GameType.HasValue || GameEditionFilter.IsAllowedIgdbGameType(i.GameType.Value, i.Id)))
                    .Select(i => i.Id)
                    .Distinct()
                    .ToList();

                var childPlatforms = await FetchChildPlatformsByBaseIdsAsync(eligibleBaseIds, token, ct);

                var nowUtc = _timeProvider.GetUtcNow();
                foreach (var item in validItems)
                {
                    var mapped = MapGamePayload(item, nowUtc, childPlatforms.GetValueOrDefault(item.Id));
                    resultsById[item.Id] = mapped;
                    cache.Set($"{ByIdCacheKeyPrefix}{item.Id}", mapped, new MemoryCacheEntryOptions { AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(6), Size = 1 });
                }
            }
        }

        return distinctIds
            .Where(resultsById.ContainsKey)
            .Select(id => resultsById[id])
            .ToList();
    }

}
