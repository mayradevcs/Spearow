using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Application.Abstractions;
using Application.Contracts;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Infrastructure.ExternalApis.SteamGridDb;

public sealed class SteamGridDbArtProvider(
    HttpClient http,
    IConfiguration configuration,
    IMemoryCache cache,
    ILogger<SteamGridDbArtProvider> logger) : IGameArtProvider
{
    public const string ImageHost = "https://cdn2.steamgriddb.com/";
    private const int MaxHeroes = 4;
    private static readonly TimeSpan CacheDuration = TimeSpan.FromHours(24);

    private sealed record Envelope<T>([property: JsonPropertyName("data")] List<T>? Data);

    private sealed record Match(
        [property: JsonPropertyName("id")] int Id,
        [property: JsonPropertyName("name")] string Name,
        [property: JsonPropertyName("release_date")] long? ReleaseDate = null);

    private sealed record Hero(
        [property: JsonPropertyName("url")] string Url,
        [property: JsonPropertyName("thumb")] string Thumb);

    public async Task<IReadOnlyList<GameArtDto>> GetHeroesAsync(string title, int releaseYear, CancellationToken ct)
    {
        var apiKey = configuration["GRIDDB_API"];
        if (string.IsNullOrWhiteSpace(apiKey)) return [];

        var cacheKey = $"steamgriddb:{Normalize(title)}:{releaseYear}";
        if (cache.TryGetValue(cacheKey, out IReadOnlyList<GameArtDto>? cached)) return cached!;

        try
        {
            var matches = await GetAsync<Match>($"search/autocomplete/{Uri.EscapeDataString(title)}", apiKey, ct);
            var game = matches
                .Where(m => Normalize(m.Name) == Normalize(title))
                .OrderByDescending(m => YearOf(m.ReleaseDate) == releaseYear)
                .FirstOrDefault();

            IReadOnlyList<GameArtDto> heroes = game is null
                ? []
                : (await GetAsync<Hero>($"heroes/game/{game.Id}?types=static&nsfw=false&humor=false&epilepsy=false", apiKey, ct))
                    .Where(h => h.Url.StartsWith(ImageHost, StringComparison.Ordinal))
                    .Take(MaxHeroes)
                    .Select(h => new GameArtDto(h.Url, h.Thumb))
                    .ToList();

            cache.Set(cacheKey, heroes, new MemoryCacheEntryOptions { AbsoluteExpirationRelativeToNow = CacheDuration, Size = 1 });
            return heroes;
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            logger.LogWarning(ex, "SteamGridDB indisponível para {Title}.", title);
            return [];
        }
    }

    private async Task<List<T>> GetAsync<T>(string path, string apiKey, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, path);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
        using var response = await http.SendAsync(request, ct);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<Envelope<T>>(ct))?.Data ?? [];
    }

    private static string Normalize(string value) =>
        new(value.Where(char.IsLetterOrDigit).Select(char.ToLowerInvariant).ToArray());

    private static int YearOf(long? unixSeconds) =>
        unixSeconds is { } seconds ? DateTimeOffset.FromUnixTimeSeconds(seconds).Year : 0;
}
