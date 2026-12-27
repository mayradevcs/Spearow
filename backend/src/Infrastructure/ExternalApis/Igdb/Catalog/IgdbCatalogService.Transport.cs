using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using Microsoft.Extensions.Caching.Memory;

namespace Infrastructure.ExternalApis.Igdb;

public sealed partial class IgdbCatalogService
{
    private const string TokenCacheKey = "twitch:igdb_token";
    private static readonly SemaphoreSlim TokenLock = new(1, 1);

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
                    AbsoluteExpirationRelativeToNow = TimeSpan.FromSeconds(ttlSeconds),
                    Size = 1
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
}
