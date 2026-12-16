using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json.Serialization;
using Application.Contracts;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace Infrastructure.ExternalApis.Igdb;

public sealed class IgdbCatalogService(
    HttpClient httpClient,
    IMemoryCache cache,
    IOptions<IgdbOptions> options) : IGameCatalogProvider
{
    private const string TokenCacheKey = "twitch:igdb_token";
    private const string SearchCacheKeyPrefix = "igdb:search:v7:";
    private const string DiscoverCacheKey = "igdb:discover:by_genre:v6";
    private const string ByIdCacheKeyPrefix = "igdb:by_id:v2:";

    private const string GameFields =
        "id, name, slug, summary, first_release_date, cover.image_id, genres.name, platforms.id, platforms.abbreviation, platforms.name, themes.name, involved_companies.company.name, involved_companies.developer";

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

    public async Task<IReadOnlyList<CatalogGameDto>> SearchAsync(string query, CancellationToken ct)
    {
        var trimmed = (query ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(trimmed))
        {
            return [];
        }

        var normalizedQuery = trimmed.ToLowerInvariant();
        var cacheKey = $"{SearchCacheKeyPrefix}{normalizedQuery}";
        if (cache.TryGetValue(cacheKey, out IReadOnlyList<CatalogGameDto>? cached) && cached is not null)
        {
            return cached;
        }

        var token = await GetAccessTokenAsync(ct);
        var sanitizedQuery = SanitizeApicalypseQuery(trimmed);

        var body =
            $"search \"{sanitizedQuery}\";\n" +
            $"fields {GameFields};\n" +
            "where game_type = 0 & cover != null;\n" +
            "limit 18;";

        var items = await PostIgdbAsync<List<IgdbGamePayload>>("games", body, token, ct) ?? [];
        var validItems = items
            .Where(i => !string.IsNullOrWhiteSpace(i.Name) && !string.IsNullOrWhiteSpace(i.Slug))
            .ToList();

        IReadOnlyList<CatalogGameDto> results = validItems
            .Select(MapGamePayload)
            .ToList();

        cache.Set(cacheKey, results, TimeSpan.FromHours(1));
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
            sb.AppendLine($"  where game_type = 0 & cover != null & genres = ({genre.GenreId}) & game_modes = (1) & total_rating_count >= 120 & version_parent = null;");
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
                    .Where(g => !string.IsNullOrWhiteSpace(g.Name) && !string.IsNullOrWhiteSpace(g.Slug))
                    .ToList(),
                StringComparer.OrdinalIgnoreCase);

        var sections = new List<GenreDiscoverySectionDto>();
        foreach (var genre in DiscoveryGenres)
        {
            if (!bySlug.TryGetValue(genre.Slug, out var rawGames) || rawGames.Count == 0)
            {
                continue;
            }

            var mappedGames = rawGames
                .Select(MapGamePayload)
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

                foreach (var item in validItems)
                {
                    var mapped = MapGamePayload(item);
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

    private static CatalogGameDto MapGamePayload(IgdbGamePayload item)
    {
        var genres = (item.Genres ?? [])
            .Select(g => NormalizeGenreName(g.Name))
            .Where(n => !string.IsNullOrWhiteSpace(n))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Cast<string>()
            .ToList();

        var platforms = IgdbPlatformNormalizer.NormalizeFromIds(
            item.Platforms?.Select(p => p.Id));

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

        return new CatalogGameDto(
            IgdbId: item.Id,
            Title: item.Name,
            Slug: item.Slug,
            CoverUrl: string.IsNullOrWhiteSpace(item.Cover?.ImageId)
                ? null
                : $"https://images.igdb.com/igdb/image/upload/t_cover_big/{item.Cover.ImageId}.jpg",
            ReleaseYear: item.FirstReleaseDate.HasValue
                ? DateTimeOffset.FromUnixTimeSeconds(item.FirstReleaseDate.Value).Year
                : null,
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
            DurationSource: null);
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
            cache.Set(TokenCacheKey, tokenPayload.AccessToken, TimeSpan.FromSeconds(ttlSeconds));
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
        [property: JsonPropertyName("involved_companies")] List<IgdbInvolvedCompanyPayload>? InvolvedCompanies);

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

    private sealed record IgdbMultiQueryResult(
        [property: JsonPropertyName("name")] string? Name,
        [property: JsonPropertyName("result")] List<IgdbGamePayload>? Result);
}
