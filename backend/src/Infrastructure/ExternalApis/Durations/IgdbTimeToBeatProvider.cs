using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json.Serialization;
using Application.Abstractions;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Infrastructure.ExternalApis.Durations;

public sealed class IgdbTimeToBeatProvider(
    HttpClient httpClient,
    IgdbCatalogService igdbCatalogService,
    IOptions<IgdbOptions> options,
    ILogger<IgdbTimeToBeatProvider> logger,
    IMemoryCache? cache = null) : IGameDurationProvider
{
    private const string CacheKeyPrefix = "igdb:ttb:v1:";
    private readonly IgdbOptions _options = options.Value;

    public async Task<GameDurationEstimate?> ResolveAsync(
        long igdbId,
        string title,
        int? releaseYear,
        string? developer,
        CancellationToken ct = default)
    {
        if (igdbId <= 0)
        {
            return null;
        }

        if (string.IsNullOrWhiteSpace(_options.ClientId) ||
            string.IsNullOrWhiteSpace(_options.ClientSecret))
        {
            logger.LogWarning(
                "Credenciais Twitch/IGDB ausentes ao resolver time_to_beat para IgdbId {IgdbId}.",
                igdbId);
            return null;
        }

        var cacheKey = $"{CacheKeyPrefix}{igdbId}";
        if (cache is not null &&
            cache.TryGetValue(cacheKey, out CachedEstimate? cached) &&
            cached is not null)
        {
            return cached.Value;
        }

        try
        {
            var token = await igdbCatalogService.GetAccessTokenAsync(ct);
            var endpoint = $"{_options.IgdbBaseUrl.TrimEnd('/')}/game_time_to_beats";
            var body =
                "fields game_id, normally, completely, count;\n" +
                $"where game_id = {igdbId} & count > 0;";

            using var request = new HttpRequestMessage(HttpMethod.Post, endpoint);
            request.Headers.Add("Client-ID", _options.ClientId);
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            request.Content = new StringContent(body, Encoding.UTF8, "text/plain");

            using var response = await httpClient.SendAsync(request, ct);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning(
                    "game_time_to_beats retornou HTTP {StatusCode} para IgdbId {IgdbId}.",
                    (int)response.StatusCode,
                    igdbId);
                return null;
            }

            var items = await response.Content.ReadFromJsonAsync<List<IgdbTimeToBeatItem>>(ct);
            var item = items?.FirstOrDefault(i => i.Count is null or > 0);
            if (item is null)
            {
                cache?.Set(cacheKey, new CachedEstimate(null), TimeSpan.FromHours(1));
                return null;
            }

            int? mainStory = item.Normally is > 0 ? item.Normally.Value / 60 : null;
            int? completionist = item.Completely is > 0 ? item.Completely.Value / 60 : null;

            if (mainStory is null && completionist is null)
            {
                cache?.Set(cacheKey, new CachedEstimate(null), TimeSpan.FromHours(1));
                return null;
            }

            var estimate = new GameDurationEstimate(
                MainStoryMinutes: mainStory,
                ExplorerMinutes: null,
                CompletionistMinutes: completionist,
                Source: "igdb");

            cache?.Set(cacheKey, new CachedEstimate(estimate), TimeSpan.FromHours(6));
            return estimate;
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            logger.LogWarning(ex, "Falha ao consultar game_time_to_beats na IGDB para IgdbId {IgdbId}.", igdbId);
            return null;
        }
    }

    private sealed record CachedEstimate(GameDurationEstimate? Value);

    private sealed record IgdbTimeToBeatItem(
        [property: JsonPropertyName("normally")] int? Normally,
        [property: JsonPropertyName("completely")] int? Completely,
        [property: JsonPropertyName("count")] int? Count);
}
