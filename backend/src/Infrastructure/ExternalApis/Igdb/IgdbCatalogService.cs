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
    private const string SearchCacheKeyPrefix = "igdb:search:";
    private static readonly SemaphoreSlim TokenLock = new(1, 1);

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
            "fields id, name, slug, first_release_date, cover.image_id;\n" +
            "where category = 0 & cover != null;\n" +
            "limit 15;";

        var gamesEndpoint = $"{_options.IgdbBaseUrl.TrimEnd('/')}/games";
        using var request = new HttpRequestMessage(HttpMethod.Post, gamesEndpoint);
        request.Headers.Add("Client-ID", _options.ClientId);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        request.Content = new StringContent(body, Encoding.UTF8, "text/plain");

        using var response = await httpClient.SendAsync(request, ct);
        response.EnsureSuccessStatusCode();

        var items = await response.Content.ReadFromJsonAsync<List<IgdbGamePayload>>(ct) ?? [];
        IReadOnlyList<CatalogGameDto> results = items
            .Where(i => !string.IsNullOrWhiteSpace(i.Name) && !string.IsNullOrWhiteSpace(i.Slug))
            .Select(i => new CatalogGameDto(
                IgdbId: i.Id,
                Title: i.Name,
                Slug: i.Slug,
                CoverUrl: string.IsNullOrWhiteSpace(i.Cover?.ImageId)
                    ? null
                    : $"https://images.igdb.com/igdb/image/upload/t_cover_big/{i.Cover.ImageId}.jpg",
                ReleaseYear: i.FirstReleaseDate.HasValue
                    ? DateTimeOffset.FromUnixTimeSeconds(i.FirstReleaseDate.Value).Year
                    : null))
            .ToList();

        cache.Set(cacheKey, results, TimeSpan.FromHours(1));
        return results;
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
        [property: JsonPropertyName("first_release_date")] long? FirstReleaseDate,
        [property: JsonPropertyName("cover")] IgdbCoverPayload? Cover);

    private sealed record IgdbCoverPayload(
        [property: JsonPropertyName("image_id")] string? ImageId);
}
