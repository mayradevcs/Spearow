using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json.Serialization;
using Application.Contracts;
using Domain.Entities;
using Domain.Services;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Infrastructure.ExternalApis.Igdb;

public sealed class IgdbCatalogService(
    HttpClient httpClient,
    IMemoryCache cache,
    IOptions<IgdbOptions> options,
    TimeProvider? timeProvider = null,
    ILogger<IgdbCatalogService>? logger = null) : IGameCatalogProvider
{
    private const string TokenCacheKey = "twitch:igdb_token";
    private const string SearchCacheKeyPrefix = "igdb:search:v16:";
    private const string DiscoverCacheKey = "igdb:discover:by_genre:v12";
    private const string ByIdCacheKeyPrefix = "igdb:by_id:v8:";
    public const string PlatformSyncCooldownPrefix = "igdb:platform_sync:v1:";
    public static readonly TimeSpan SearchCacheDuration = TimeSpan.FromMinutes(20);

    private const string SearchGameFields =
        "id, name, slug, summary, first_release_date, aggregated_rating, cover.image_id, genres.name, platforms.id, platforms.abbreviation, platforms.name, themes.name, involved_companies.company.name, involved_companies.developer, franchises.slug, franchises.name, franchise.slug, franchise.name, collections.slug, collections.name, collection.slug, collection.name, version_parent, game_type";

    private const string GameFields =
        "id, name, slug, summary, first_release_date, aggregated_rating, cover.image_id, genres.name, platforms.id, platforms.abbreviation, platforms.name, themes.name, involved_companies.company.name, involved_companies.developer, franchises.slug, franchises.name, franchise.slug, franchise.name, collections.slug, collections.name, collection.slug, collection.name, version_parent, game_type";

    private static readonly SemaphoreSlim TokenLock = new(1, 1);

    private static readonly (string Slug, string Name, string Tagline, int GenreId)[] DiscoveryGenres =
    [
        ("rpg", "RPG", "Mundos vastos, progressão profunda e histórias inesquecíveis", 12),
        ("aventura", "Aventura", "Exploração narrativa, jornadas épicas e atmosferas marcantes", 31),
        ("acao-combate", "Ação & Combate", "Combate visceral, chefes memoráveis e adrenalina pura", 25),
        ("shooter", "Shooter", "Campanhas cinematográficas de tiro em primeira e terceira pessoa", 5),
        ("indie", "Indie", "Pérolas autorais com direção de arte e mecânicas criativas", 32),
        ("plataforma", "Plataforma", "Precisão, level design brilhante e clássicos modernos", 8)
    ];

    private static readonly Dictionary<string, string> GenreDisplayNames = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Role-playing (RPG)"] = "RPG",
        ["Adventure"] = "Aventura",
        ["Hack and slash/Beat 'em up"] = "Ação & Combate",
        ["Shooter"] = "Shooter",
        ["Indie"] = "Indie",
        ["Platform"] = "Plataforma",
        ["Strategy"] = "Estratégia",
        ["Turn-based strategy (TBS)"] = "Estratégia por Turnos",
        ["Real Time Strategy (RTS)"] = "RTS",
        ["Tactical"] = "Tático",
        ["Fighting"] = "Luta",
        ["Racing"] = "Corrida",
        ["Puzzle"] = "Puzzle",
        ["Simulator"] = "Simulador",
        ["Point-and-click"] = "Point & Click",
        ["Visual Novel"] = "Visual Novel",
        ["Arcade"] = "Arcade",
        ["Sport"] = "Esporte",
        ["Music"] = "Musical",
        ["Card & Board Game"] = "Cartas & Tabuleiro"
    };

    private static readonly Dictionary<string, string> ThemeDisplayNames = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Action"] = "Ação",
        ["Fantasy"] = "Fantasia",
        ["Science fiction"] = "Ficção Científica",
        ["Horror"] = "Terror",
        ["Thriller"] = "Suspense",
        ["Survival"] = "Sobrevivência",
        ["Historical"] = "Histórico",
        ["Mystery"] = "Mistério",
        ["Drama"] = "Drama",
        ["Open world"] = "Mundo Aberto",
        ["Stealth"] = "Furtividade",
        ["Comedy"] = "Comédia"
    };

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

    private async Task<T?> PostIgdbAsync<T>(string resource, string body, string token, CancellationToken ct)
    {
        var endpoint = $"{_options.IgdbBaseUrl.TrimEnd('/')}/{resource}";
        using var request = new HttpRequestMessage(HttpMethod.Post, endpoint);
        request.Headers.Add("Client-ID", _options.ClientId);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        request.Content = new StringContent(body, Encoding.UTF8, "text/plain");

        using var response = await httpClient.SendAsync(request, ct);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<T>(ct);
    }

    private static CatalogGameDto MapGamePayload(
        IgdbGamePayload item,
        DateTimeOffset nowUtc,
        IReadOnlyList<string>? extraPlatforms = null)
    {
        var genres = (item.Genres ?? [])
            .Select(g => NormalizeGenreName(g.Name))
            .Where(n => !string.IsNullOrWhiteSpace(n))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Cast<string>()
            .ToList();

        var basePlatforms = ExtractCanonicalPlatforms(item.Platforms);
        var platforms = IgdbPlatformNormalizer.MergeCanonical(basePlatforms, extraPlatforms);

        var developer = item.InvolvedCompanies?
            .FirstOrDefault(ic => ic.Developer == true && !string.IsNullOrWhiteSpace(ic.Company?.Name))
            ?.Company?.Name?.Trim()
            ?? item.InvolvedCompanies?
                .FirstOrDefault(ic => !string.IsNullOrWhiteSpace(ic.Company?.Name))
                ?.Company?.Name?.Trim();

        var summary = string.IsNullOrWhiteSpace(item.Summary)
            ? null
            : item.Summary.Trim();

        var themes = (item.Themes ?? [])
            .Select(t => NormalizeDisplayName(t.Name, ThemeDisplayNames))
            .Where(n => !string.IsNullOrWhiteSpace(n))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Cast<string>()
            .ToList();

        var franchise = item.Franchises?
            .FirstOrDefault(f => !string.IsNullOrWhiteSpace(f.Name))
            ?? (item.Franchise is not null && !string.IsNullOrWhiteSpace(item.Franchise.Name)
                ? item.Franchise
                : null)
            ?? item.Collections?
                .FirstOrDefault(c => !string.IsNullOrWhiteSpace(c.Name))
            ?? (item.Collection is not null && !string.IsNullOrWhiteSpace(item.Collection.Name)
                ? item.Collection
                : null);

        var franchiseSlug = string.IsNullOrWhiteSpace(franchise?.Slug)
            ? null
            : franchise.Slug.Trim().ToLowerInvariant();
        var franchiseName = string.IsNullOrWhiteSpace(franchise?.Name)
            ? null
            : franchise.Name.Trim();

        var collection = item.Collections?
            .FirstOrDefault(c => !string.IsNullOrWhiteSpace(c.Name))
            ?? (item.Collection is not null && !string.IsNullOrWhiteSpace(item.Collection.Name)
                ? item.Collection
                : null);
        var collectionName = string.IsNullOrWhiteSpace(collection?.Name)
            ? franchiseName
            : collection.Name.Trim();

        int? criticRating = item.AggregatedRating.HasValue
            ? (int)Math.Round(item.AggregatedRating.Value, MidpointRounding.AwayFromZero)
            : null;

        DateTimeOffset? firstReleaseDate = item.FirstReleaseDate.HasValue
            ? DateTimeOffset.FromUnixTimeSeconds(item.FirstReleaseDate.Value)
            : null;
        var isUnreleased = Game.IsReleaseDateInFuture(firstReleaseDate, nowUtc);

        return new CatalogGameDto(
            IgdbId: item.Id,
            Title: item.Name,
            Slug: item.Slug,
            CoverUrl: string.IsNullOrWhiteSpace(item.Cover?.ImageId)
                ? null
                : $"https://images.igdb.com/igdb/image/upload/t_cover_big/{item.Cover.ImageId}.jpg",
            ReleaseYear: firstReleaseDate?.Year,
            Genres: genres,
            Platforms: platforms,
            TimeToBeatHastilyMinutes: null,
            TimeToBeatNormallyMinutes: null,
            TimeToBeatCompletelyMinutes: null,
            Summary: summary,
            Developer: developer,
            Themes: themes,
            GameModes: [],
            MainStoryMinutes: null,
            ExplorerMinutes: null,
            CompletionistMinutes: null,
            DurationSource: null,
            VersionParentId: item.VersionParent,
            GameType: item.GameType,
            FranchiseSlug: franchiseSlug,
            FranchiseName: franchiseName,
            FirstReleaseDate: firstReleaseDate,
            IsUnreleased: isUnreleased,
            CriticRating: criticRating,
            CollectionName: collectionName);
    }

    private static bool IsCatalogEligiblePayload(IgdbGamePayload item)
    {
        if (string.IsNullOrWhiteSpace(item.Name) || string.IsNullOrWhiteSpace(item.Slug))
        {
            return false;
        }

        if (item.VersionParent is not null)
        {
            return false;
        }

        if (item.GameType.HasValue && !GameEditionFilter.IsAllowedIgdbGameType(item.GameType.Value))
        {
            return false;
        }

        return !GameEditionFilter.IsCommercialEditionTitle(item.Name);
    }

    private static List<CatalogGameDto> DeduplicateSearchResults(IEnumerable<CatalogGameDto> candidates)
    {
        var results = new List<CatalogGameDto>();
        var indexByIgdbId = new Dictionary<int, int>();
        var indexByTitleKey = new Dictionary<string, int>(StringComparer.Ordinal);

        foreach (var candidate in candidates)
        {
            var titleKey = GameEditionFilter.NormalizeTitleKey(candidate.Title);
            var titleDedupeKey = string.IsNullOrEmpty(titleKey)
                ? string.Empty
                : $"{titleKey}|{candidate.ReleaseYear?.ToString() ?? "unknown"}";

            if (candidate.IgdbId > 0 && indexByIgdbId.TryGetValue(candidate.IgdbId, out var existingById))
            {
                if (IsPreferredCandidate(candidate, results[existingById]))
                {
                    results[existingById] = candidate;
                }
                continue;
            }

            if (!string.IsNullOrEmpty(titleDedupeKey) && indexByTitleKey.TryGetValue(titleDedupeKey, out var existingByTitle))
            {
                if (IsPreferredCandidate(candidate, results[existingByTitle]))
                {
                    results[existingByTitle] = candidate;
                    if (candidate.IgdbId > 0)
                    {
                        indexByIgdbId[candidate.IgdbId] = existingByTitle;
                    }
                }
                continue;
            }

            var idx = results.Count;
            results.Add(candidate);
            if (candidate.IgdbId > 0)
            {
                indexByIgdbId[candidate.IgdbId] = idx;
            }
            if (!string.IsNullOrEmpty(titleDedupeKey))
            {
                indexByTitleKey[titleDedupeKey] = idx;
            }
        }

        return results;
    }

    private static bool IsPreferredCandidate(CatalogGameDto candidate, CatalogGameDto current)
    {
        var candidateTypeRank = GetGameTypePriority(candidate.GameType);
        var currentTypeRank = GetGameTypePriority(current.GameType);
        if (candidateTypeRank != currentTypeRank)
        {
            return candidateTypeRank < currentTypeRank;
        }

        var candidateYear = candidate.ReleaseYear ?? int.MaxValue;
        var currentYear = current.ReleaseYear ?? int.MaxValue;
        return candidateYear < currentYear;
    }

    private static int GetGameTypePriority(int? gameType) => gameType switch
    {
        0 => 0,
        null => 1,
        8 => 2,
        _ => 3
    };

    private async Task<Dictionary<int, List<string>>> FetchChildPlatformsByBaseIdsAsync(
        IReadOnlyCollection<int> baseGameIds,
        string token,
        CancellationToken ct)
    {
        var result = new Dictionary<int, HashSet<string>>();
        var distinctIds = baseGameIds
            .Where(id => id > 0)
            .Distinct()
            .ToList();

        if (distinctIds.Count == 0)
        {
            return [];
        }

        var idSet = distinctIds.ToHashSet();

        try
        {
            foreach (var chunk in distinctIds.Chunk(50))
            {
                string body;
                if (chunk.Length == 1)
                {
                    var id = chunk[0];
                    body =
                        "fields platforms.id, platforms.abbreviation, platforms.name, game_type, version_parent, parent_game;\n" +
                        $"where (version_parent = {id} | parent_game = {id}) & game_type = (9, 10, 11);\n" +
                        "limit 20;";
                }
                else
                {
                    var idList = string.Join(',', chunk);
                    var limit = Math.Min(500, chunk.Length * 20);
                    body =
                        "fields platforms.id, platforms.abbreviation, platforms.name, game_type, version_parent, parent_game;\n" +
                        $"where (version_parent = ({idList}) | parent_game = ({idList})) & game_type = (9, 10, 11);\n" +
                        $"limit {limit};";
                }

                var children = await PostIgdbAsync<List<IgdbChildPlatformPayload>>("games", body, token, ct) ?? [];
                foreach (var child in children)
                {
                    if (child.GameType.HasValue && child.GameType.Value is not (9 or 10 or 11))
                    {
                        continue;
                    }

                    var childPlatforms = ExtractCanonicalPlatforms(child.Platforms);
                    if (childPlatforms.Count == 0)
                    {
                        continue;
                    }

                    if (child.VersionParent is > 0 && idSet.Contains(child.VersionParent.Value))
                    {
                        AddPlatforms(result, child.VersionParent.Value, childPlatforms);
                    }

                    if (child.ParentGame is > 0 && idSet.Contains(child.ParentGame.Value))
                    {
                        AddPlatforms(result, child.ParentGame.Value, childPlatforms);
                    }
                }
            }
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            logger?.LogWarning(
                ex,
                "Falha ao consultar plataformas de versões filhas na IGDB para {Count} jogos base.",
                distinctIds.Count);
        }

        return result.ToDictionary(
            kvp => kvp.Key,
            kvp => IgdbPlatformNormalizer.MergeCanonical(kvp.Value));
    }

    private async Task<List<CatalogGameDto>> ResolveBaseGamesFromRemasterQueryAsync(
        string rawQuery,
        string token,
        CancellationToken ct)
    {
        try
        {
            var sanitized = SanitizeApicalypseQuery(rawQuery);
            var body =
                $"search \"{sanitized}\";\n" +
                "fields id, version_parent, parent_game, game_type;\n" +
                "where game_type = (9, 10, 11) & (version_parent != null | parent_game != null);\n" +
                "limit 10;";

            var remasters = await PostIgdbAsync<List<IgdbChildPlatformPayload>>("games", body, token, ct) ?? [];
            var parentIds = remasters
                .SelectMany(r => new[] { r.VersionParent, r.ParentGame })
                .Where(id => id is > 0)
                .Select(id => id!.Value)
                .Distinct()
                .ToList();

            if (parentIds.Count == 0)
            {
                return [];
            }

            var resolved = await GetByIdsAsync(parentIds, ct);
            var eligible = resolved
                .Where(item =>
                    item.VersionParentId is null or <= 0 &&
                    (!item.GameType.HasValue || GameEditionFilter.IsAllowedIgdbGameType(item.GameType.Value)) &&
                    !GameEditionFilter.IsCommercialEditionTitle(item.Title))
                .ToList();

            return DeduplicateSearchResults(eligible);
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            logger?.LogWarning(
                ex,
                "Falha ao resolver jogos base a partir da consulta de remaster '{Query}' na IGDB.",
                rawQuery);
            return [];
        }
    }

    private static List<CatalogGameDto> PrioritizeRemakeResults(IReadOnlyList<CatalogGameDto> results) =>
        results
            .OrderBy(item =>
            {
                if (item.GameType == 8) return 0;
                if (item.Title.Contains("remake", StringComparison.OrdinalIgnoreCase)) return 1;
                return 2;
            })
            .ToList();

    private static void AddPlatforms(
        Dictionary<int, HashSet<string>> target,
        int baseGameId,
        IEnumerable<string> platforms)
    {
        if (!target.TryGetValue(baseGameId, out var set))
        {
            set = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            target[baseGameId] = set;
        }

        foreach (var platform in platforms)
        {
            set.Add(platform);
        }
    }

    private static List<string> ExtractCanonicalPlatforms(List<IgdbPlatformPayload>? platforms)
    {
        if (platforms is null || platforms.Count == 0)
        {
            return [];
        }

        var collected = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var platform in platforms)
        {
            if (platform.Id > 0)
            {
                foreach (var canonical in IgdbPlatformNormalizer.NormalizeFromIds([platform.Id]))
                {
                    collected.Add(canonical);
                }
            }
            else
            {
                var label = IgdbPlatformNormalizer.NormalizeLabel(platform.Abbreviation)
                    ?? IgdbPlatformNormalizer.NormalizeLabel(platform.Name);
                if (label is not null)
                {
                    collected.Add(label);
                }
            }
        }

        return IgdbPlatformNormalizer.MergeCanonical(collected);
    }

    private static string? NormalizeDisplayName(string? raw, IReadOnlyDictionary<string, string> map)
    {
        var trimmed = raw?.Trim();
        if (string.IsNullOrWhiteSpace(trimmed)) return null;
        return map.TryGetValue(trimmed, out var mapped) ? mapped : trimmed;
    }

    private static string? NormalizeGenreName(string? raw)
    {
        var trimmed = raw?.Trim();
        if (string.IsNullOrWhiteSpace(trimmed)) return null;
        return GenreDisplayNames.TryGetValue(trimmed, out var mapped) ? mapped : trimmed;
    }

    public async Task<string> GetAccessTokenAsync(CancellationToken ct)
    {
        if (cache.TryGetValue(TokenCacheKey, out string? cachedToken) && !string.IsNullOrWhiteSpace(cachedToken))
        {
            return cachedToken;
        }

        await TokenLock.WaitAsync(ct);
        try
        {
            if (cache.TryGetValue(TokenCacheKey, out cachedToken) && !string.IsNullOrWhiteSpace(cachedToken))
            {
                return cachedToken;
            }

            using var form = new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["client_id"] = _options.ClientId,
                ["client_secret"] = _options.ClientSecret,
                ["grant_type"] = "client_credentials"
            });

            using var response = await httpClient.PostAsync(_options.TwitchTokenUrl, form, ct);
            response.EnsureSuccessStatusCode();

            var tokenPayload = await response.Content.ReadFromJsonAsync<TwitchTokenPayload>(ct)
                               ?? throw new InvalidOperationException("Resposta inválida ao obter token OAuth2 da Twitch.");

            var ttlSeconds = Math.Max(60, tokenPayload.ExpiresIn - 3600);
            cache.Set(
                TokenCacheKey,
                tokenPayload.AccessToken,
                new MemoryCacheEntryOptions
                {
                    AbsoluteExpirationRelativeToNow = TimeSpan.FromSeconds(ttlSeconds)
                });
            return tokenPayload.AccessToken;
        }
        finally
        {
            TokenLock.Release();
        }
    }

    internal static string SanitizeApicalypseQuery(string query) =>
        query
            .Replace("\\", string.Empty)
            .Replace("\"", string.Empty)
            .Replace("\r", " ")
            .Replace("\n", " ")
            .Trim();

    private sealed record TwitchTokenPayload(
        [property: JsonPropertyName("access_token")] string AccessToken,
        [property: JsonPropertyName("expires_in")] int ExpiresIn);

    private sealed record IgdbGamePayload(
        [property: JsonPropertyName("id")] int Id,
        [property: JsonPropertyName("name")] string Name,
        [property: JsonPropertyName("slug")] string Slug,
        [property: JsonPropertyName("summary")] string? Summary,
        [property: JsonPropertyName("first_release_date")] long? FirstReleaseDate,
        [property: JsonPropertyName("cover")] IgdbCoverPayload? Cover,
        [property: JsonPropertyName("genres")] List<IgdbNamedPayload>? Genres,
        [property: JsonPropertyName("platforms")] List<IgdbPlatformPayload>? Platforms,
        [property: JsonPropertyName("themes")] List<IgdbNamedPayload>? Themes,
        [property: JsonPropertyName("game_modes")] List<IgdbNamedPayload>? GameModes,
        [property: JsonPropertyName("involved_companies")] List<IgdbInvolvedCompanyPayload>? InvolvedCompanies,
        [property: JsonPropertyName("aggregated_rating")] double? AggregatedRating = null,
        [property: JsonPropertyName("franchises")] List<IgdbFranchisePayload>? Franchises = null,
        [property: JsonPropertyName("franchise")] IgdbFranchisePayload? Franchise = null,
        [property: JsonPropertyName("collections")] List<IgdbFranchisePayload>? Collections = null,
        [property: JsonPropertyName("collection")] IgdbFranchisePayload? Collection = null,
        [property: JsonPropertyName("version_parent")] int? VersionParent = null,
        [property: JsonPropertyName("game_type")] int? GameType = null);

    private sealed record IgdbFranchisePayload(
        [property: JsonPropertyName("slug")] string? Slug,
        [property: JsonPropertyName("name")] string? Name);

    private sealed record IgdbPlatformPayload(
        [property: JsonPropertyName("id")] int Id,
        [property: JsonPropertyName("name")] string? Name = null,
        [property: JsonPropertyName("abbreviation")] string? Abbreviation = null);

    private sealed record IgdbCoverPayload(
        [property: JsonPropertyName("image_id")] string? ImageId);

    private sealed record IgdbNamedPayload(
        [property: JsonPropertyName("name")] string? Name);

    private sealed record IgdbInvolvedCompanyPayload(
        [property: JsonPropertyName("developer")] bool? Developer,
        [property: JsonPropertyName("company")] IgdbNamedPayload? Company);

    private sealed record IgdbChildPlatformPayload(
        [property: JsonPropertyName("id")] int Id,
        [property: JsonPropertyName("platforms")] List<IgdbPlatformPayload>? Platforms,
        [property: JsonPropertyName("game_type")] int? GameType = null,
        [property: JsonPropertyName("version_parent")] int? VersionParent = null,
        [property: JsonPropertyName("parent_game")] int? ParentGame = null);

    private sealed record IgdbMultiQueryResult(
        [property: JsonPropertyName("name")] string? Name,
        [property: JsonPropertyName("result")] List<IgdbGamePayload>? Result);
}
