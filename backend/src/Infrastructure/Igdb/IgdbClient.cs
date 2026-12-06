using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json.Serialization;
using Domain.Entities;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace Infrastructure.Igdb;

public interface IIgdbCatalogClient
{
    Task<IReadOnlyList<Game>> SearchAndCacheCampaignGamesAsync(string query, CancellationToken ct = default);
}

public sealed class IgdbCatalogClient(
    HttpClient httpClient,
    IConfiguration configuration,
    AppDbContext db,
    TimeProvider timeProvider) : IIgdbCatalogClient
{
    private string? _cachedToken;
    private DateTimeOffset _tokenExpiresAt;

    public async Task<IReadOnlyList<Game>> SearchAndCacheCampaignGamesAsync(
        string query,
        CancellationToken ct = default)
    {
        var clientId = configuration["Igdb:ClientId"]
                       ?? Environment.GetEnvironmentVariable("IGDB_CLIENT_ID");
        var clientSecret = configuration["Igdb:ClientSecret"]
                           ?? Environment.GetEnvironmentVariable("IGDB_CLIENT_SECRET");
        if (string.IsNullOrWhiteSpace(clientId) || string.IsNullOrWhiteSpace(clientSecret))
        {
            return await db.Games
                .Where(g => EF.Functions.Like(g.Title, $"%{query.Trim()}%"))
                .ToListAsync(ct);
        }

        var token = await GetTwitchTokenAsync(clientId, clientSecret, ct);
        var sanitizedQuery = query.Replace("\"", string.Empty).Trim();

        var body =
            $"fields name, cover.image_id, first_release_date, genres.name, platforms.name, game_modes; " +
            $"search \"{sanitizedQuery}\"; " +
            $"where game_modes = (1) & category = (0, 8, 9) & version_parent = null; " +
            $"limit 10;";

        using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.igdb.com/v4/games");
        req.Headers.Add("Client-ID", clientId);
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        req.Content = new StringContent(body, Encoding.UTF8, "text/plain");

        using var resp = await httpClient.SendAsync(req, ct);
        resp.EnsureSuccessStatusCode();

        var items = await resp.Content.ReadFromJsonAsync<List<IgdbGameResponse>>(ct) ?? [];
        var results = new List<Game>();

        foreach (var item in items)
        {
            var existing = await db.Games.FirstOrDefaultAsync(g => g.IgdbId == item.Id, ct);
            if (existing is not null)
            {
                results.Add(existing);
                continue;
            }

            var genres = item.Genres?.Select(g => g.Name).Where(n => !string.IsNullOrWhiteSpace(n)).ToList()
                         ?? ["Aventura"];
            var platforms = item.Platforms?.Select(p => p.Name).Where(n => !string.IsNullOrWhiteSpace(n)).ToList()
                            ?? ["PC"];
            var year = item.FirstReleaseDate.HasValue
                ? DateTimeOffset.FromUnixTimeSeconds(item.FirstReleaseDate.Value).Year
                : timeProvider.GetUtcNow().Year;
            var coverUrl = !string.IsNullOrWhiteSpace(item.Cover?.ImageId)
                ? $"https://images.igdb.com/igdb/image/upload/t_cover_big/{item.Cover.ImageId}.jpg"
                : string.Empty;

            var game = Game.Create(
                item.Id,
                item.Name ?? "Sem título",
                coverUrl,
                year,
                genres!,
                platforms!,
                hasSinglePlayerCampaign: item.GameModes?.Contains(1) ?? true);

            db.Games.Add(game);
            results.Add(game);
        }

        await db.SaveChangesAsync(ct);
        return results;
    }

    private async Task<string> GetTwitchTokenAsync(string clientId, string clientSecret, CancellationToken ct)
    {
        var now = timeProvider.GetUtcNow();
        if (!string.IsNullOrWhiteSpace(_cachedToken) && now < _tokenExpiresAt)
        {
            return _cachedToken;
        }

        var url = $"https://id.twitch.tv/oauth2/token?client_id={Uri.EscapeDataString(clientId)}&client_secret={Uri.EscapeDataString(clientSecret)}&grant_type=client_credentials";
        using var resp = await httpClient.PostAsync(url, null, ct);
        resp.EnsureSuccessStatusCode();

        var tokenPayload = await resp.Content.ReadFromJsonAsync<TwitchTokenResponse>(ct)
                           ?? throw new InvalidOperationException("Falha ao obter token Twitch OAuth2.");

        _cachedToken = tokenPayload.AccessToken;
        _tokenExpiresAt = now.AddSeconds(Math.Max(60, tokenPayload.ExpiresIn - 60));
        return _cachedToken;
    }

    private sealed record TwitchTokenResponse(
        [property: JsonPropertyName("access_token")] string AccessToken,
        [property: JsonPropertyName("expires_in")] int ExpiresIn);

    private sealed record IgdbGameResponse(
        [property: JsonPropertyName("id")] long Id,
        [property: JsonPropertyName("name")] string? Name,
        [property: JsonPropertyName("cover")] IgdbCover? Cover,
        [property: JsonPropertyName("first_release_date")] long? FirstReleaseDate,
        [property: JsonPropertyName("genres")] List<IgdbNamed>? Genres,
        [property: JsonPropertyName("platforms")] List<IgdbNamed>? Platforms,
        [property: JsonPropertyName("game_modes")] List<int>? GameModes);

    private sealed record IgdbCover([property: JsonPropertyName("image_id")] string? ImageId);
    private sealed record IgdbNamed([property: JsonPropertyName("name")] string? Name);
}
