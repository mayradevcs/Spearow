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
    private const string SearchCacheKeyPrefix = "igdb:search:v2:";
    private const string DiscoverCacheKey = "igdb:discover:by_genre:v1";

    private const string GameFields =
        "id, name, slug, summary, first_release_date, cover.image_id, genres.name, platforms.name, involved_companies.company.name, involved_companies.developer";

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

    private static readonly Dictionary<string, string> PlatformDisplayNames = new(StringComparer.OrdinalIgnoreCase)
    {
        ["PC (Microsoft Windows)"] = "PC",
        ["Mac"] = "macOS",
        ["PlayStation 5"] = "PlayStation 5",
        ["PlayStation 4"] = "PlayStation 4",
        ["PlayStation 3"] = "PlayStation 3",
        ["PlayStation 2"] = "PlayStation 2",
        ["PlayStation"] = "PlayStation",
        ["Xbox Series X|S"] = "Xbox Series X|S",
        ["Xbox One"] = "Xbox One",
        ["Xbox 360"] = "Xbox 360",
        ["Nintendo Switch"] = "Nintendo Switch",
        ["Nintendo Switch 2"] = "Nintendo Switch 2",
        ["Super Nintendo Entertainment System"] = "Super Nintendo",
        ["Nintendo Entertainment System"] = "NES",
        ["Nintendo 64"] = "Nintendo 64",
        ["Game Boy Advance"] = "GBA",
        ["Nintendo DS"] = "Nintendo DS",
        ["Nintendo 3DS"] = "Nintendo 3DS",
        ["Wii U"] = "Wii U",
        ["PlayStation Portable"] = "PSP",
        ["PlayStation Vita"] = "PS Vita",
        ["iOS"] = "iOS",
        ["Android"] = "Android",
        ["Linux"] = "Linux"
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

        var timeToBeats = await FetchTimeToBeatsSafeAsync(validItems.Select(i => i.Id), token, ct);

        IReadOnlyList<CatalogGameDto> results = validItems
            .Select(i => MapGamePayload(i, timeToBeats))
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

        var allGameIds = bySlug.Values
            .SelectMany(list => list.Select(g => g.Id))
            .Distinct()
            .ToList();

        var timeToBeats = await FetchTimeToBeatsSafeAsync(allGameIds, token, ct);

        var sections = new List<GenreDiscoverySectionDto>();
        foreach (var genre in DiscoveryGenres)
        {
            if (!bySlug.TryGetValue(genre.Slug, out var rawGames) || rawGames.Count == 0)
            {
                continue;
            }

            var mappedGames = rawGames
                .Select(g => MapGamePayload(g, timeToBeats))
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

    private async Task<Dictionary<int, IgdbTimeToBeatPayload>> FetchTimeToBeatsSafeAsync(
        IEnumerable<int> gameIds,
        string token,
        CancellationToken ct)
    {
        var distinctIds = gameIds.Where(id => id > 0).Distinct().ToList();
        if (distinctIds.Count == 0)
        {
            return [];
        }

        try
        {
            var idList = string.Join(',', distinctIds);
            var body =
                "fields game_id, hastily, normally, completely;\n" +
                $"where game_id = ({idList});\n" +
                $"limit {Math.Min(distinctIds.Count, 100)};";

            var endpoint = $"{_options.IgdbBaseUrl.TrimEnd('/')}/game_time_to_beats";
            using var request = new HttpRequestMessage(HttpMethod.Post, endpoint);
            request.Headers.Add("Client-ID", _options.ClientId);
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            request.Content = new StringContent(body, Encoding.UTF8, "text/plain");

            using var response = await httpClient.SendAsync(request, ct);
            if (!response.IsSuccessStatusCode)
            {
                return [];
            }

            var items = await response.Content.ReadFromJsonAsync<List<IgdbTimeToBeatPayload>>(ct) ?? [];
            var map = new Dictionary<int, IgdbTimeToBeatPayload>();
            foreach (var item in items)
            {
                if (item.GameId > 0 && !map.ContainsKey(item.GameId))
                {
                    map[item.GameId] = item;
                }
            }

            return map;
        }
        catch
        {
            return [];
        }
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
        IReadOnlyDictionary<int, IgdbTimeToBeatPayload> timeToBeats)
    {
        timeToBeats.TryGetValue(item.Id, out var ttb);

        var genres = (item.Genres ?? [])
            .Select(g => NormalizeGenreName(g.Name))
            .Where(n => !string.IsNullOrWhiteSpace(n))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Cast<string>()
            .ToList();

        var platforms = (item.Platforms ?? [])
            .Select(p => NormalizePlatformName(p.Name))
            .Where(n => !string.IsNullOrWhiteSpace(n))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Cast<string>()
            .ToList();

        var developer = item.InvolvedCompanies?
            .FirstOrDefault(ic => ic.Developer == true && !string.IsNullOrWhiteSpace(ic.Company?.Name))
            ?.Company?.Name?.Trim()
            ?? item.InvolvedCompanies?
                .FirstOrDefault(ic => !string.IsNullOrWhiteSpace(ic.Company?.Name))
                ?.Company?.Name?.Trim();

        var summary = string.IsNullOrWhiteSpace(item.Summary)
            ? null
            : item.Summary.Trim();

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
            TimeToBeatHastilyMinutes: SecondsToMinutes(ttb?.Hastily),
            TimeToBeatNormallyMinutes: SecondsToMinutes(ttb?.Normally),
            TimeToBeatCompletelyMinutes: SecondsToMinutes(ttb?.Completely),
            Summary: summary,
            Developer: developer);
    }

    private static int? SecondsToMinutes(int? seconds) =>
        seconds is > 0 ? Math.Max(15, (int)Math.Round(seconds.Value / 60.0)) : null;

    private static string? NormalizeGenreName(string? raw)
    {
        var trimmed = raw?.Trim();
        if (string.IsNullOrWhiteSpace(trimmed)) return null;
        return GenreDisplayNames.TryGetValue(trimmed, out var mapped) ? mapped : trimmed;
    }

    private static string? NormalizePlatformName(string? raw)
    {
        var trimmed = raw?.Trim();
        if (string.IsNullOrWhiteSpace(trimmed)) return null;
        return PlatformDisplayNames.TryGetValue(trimmed, out var mapped) ? mapped : trimmed;
    }

    private async Task<string> GetAccessTokenAsync(CancellationToken ct)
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
        [property: JsonPropertyName("platforms")] List<IgdbNamedPayload>? Platforms,
        [property: JsonPropertyName("involved_companies")] List<IgdbInvolvedCompanyPayload>? InvolvedCompanies);

    private sealed record IgdbCoverPayload(
        [property: JsonPropertyName("image_id")] string? ImageId);

    private sealed record IgdbNamedPayload(
        [property: JsonPropertyName("name")] string? Name);

    private sealed record IgdbInvolvedCompanyPayload(
        [property: JsonPropertyName("developer")] bool? Developer,
        [property: JsonPropertyName("company")] IgdbNamedPayload? Company);

    private sealed record IgdbTimeToBeatPayload(
        [property: JsonPropertyName("game_id")] int GameId,
        [property: JsonPropertyName("hastily")] int? Hastily,
        [property: JsonPropertyName("normally")] int? Normally,
        [property: JsonPropertyName("completely")] int? Completely);

    private sealed record IgdbMultiQueryResult(
        [property: JsonPropertyName("name")] string? Name,
        [property: JsonPropertyName("result")] List<IgdbGamePayload>? Result);
}
