using System.Net;
using System.Text;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public class IgdbCatalogServiceTests
{
    [Test]
    public async Task SearchAsync_CachesOAuth2TokenAcrossSearches_AndCachesSearchResults()
    {
        var handler = new FakeIgdbHttpMessageHandler();
        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var options = Options.Create(new IgdbOptions
        {
            ClientId = "test-client-id",
            ClientSecret = "test-client-secret",
            TwitchTokenUrl = "https://id.twitch.tv/oauth2/token",
            IgdbBaseUrl = "https://api.igdb.com/v4"
        });

        var service = new IgdbCatalogService(httpClient, cache, options);

        var first = await service.SearchAsync("Silent Hill 2", CancellationToken.None);
        var second = await service.SearchAsync("Alan Wake 2", CancellationToken.None);
        var cachedRepeat = await service.SearchAsync("  silent hill 2  ", CancellationToken.None);

        Assert.That(handler.TokenRequestCount, Is.EqualTo(1));
        Assert.That(handler.GamesRequestCount, Is.EqualTo(2));
        Assert.That(first.Count, Is.EqualTo(1));
        Assert.That(second.Count, Is.EqualTo(1));
        Assert.That(cachedRepeat.Count, Is.EqualTo(1));
    }

    [Test]
    public async Task SearchAsync_ParsesIgdbJson_BuildsCoverUrl_AndExtractsReleaseYear()
    {
        var handler = new FakeIgdbHttpMessageHandler();
        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var options = Options.Create(new IgdbOptions
        {
            ClientId = "test-client-id",
            ClientSecret = "test-client-secret"
        });

        var service = new IgdbCatalogService(httpClient, cache, options);
        var results = await service.SearchAsync("Silent Hill 2", CancellationToken.None);

        Assert.That(results.Count, Is.EqualTo(1));
        var game = results[0];
        Assert.That(game.IgdbId, Is.EqualTo(215206));
        Assert.That(game.Title, Is.EqualTo("Silent Hill 2"));
        Assert.That(game.Slug, Is.EqualTo("silent-hill-2"));
        Assert.That(game.CoverUrl, Is.EqualTo("https://images.igdb.com/igdb/image/upload/t_cover_big/co891v.jpg"));
        Assert.That(game.ReleaseYear, Is.EqualTo(2024));
    }

    [Test]
    public async Task SearchAsync_SanitizesQuotesInApicalypseQuery_AndSendsRequiredHeaders()
    {
        var handler = new FakeIgdbHttpMessageHandler();
        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var options = Options.Create(new IgdbOptions
        {
            ClientId = "my-client-id",
            ClientSecret = "my-secret"
        });

        var service = new IgdbCatalogService(httpClient, cache, options);
        await service.SearchAsync("Silent \"Hill\" \\ 2\n", CancellationToken.None);

        Assert.That(handler.LastGamesBody, Does.Contain("search \"Silent Hill  2\";"));
        Assert.That(handler.LastClientIdHeader, Is.EqualTo("my-client-id"));
        Assert.That(handler.LastAuthorizationHeader, Is.EqualTo("Bearer fake-twitch-token"));
    }

    private sealed class FakeIgdbHttpMessageHandler : HttpMessageHandler
    {
        public int TokenRequestCount { get; private set; }
        public int GamesRequestCount { get; private set; }
        public string? LastGamesBody { get; private set; }
        public string? LastClientIdHeader { get; private set; }
        public string? LastAuthorizationHeader { get; private set; }

        protected override async Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            var url = request.RequestUri!.ToString();

            if (url.Contains("oauth2/token", StringComparison.OrdinalIgnoreCase))
            {
                TokenRequestCount++;
                const string tokenJson = """{"access_token":"fake-twitch-token","expires_in":7200,"token_type":"bearer"}""";
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(tokenJson, Encoding.UTF8, "application/json")
                };
            }

            if (url.EndsWith("/games", StringComparison.OrdinalIgnoreCase))
            {
                GamesRequestCount++;
                LastGamesBody = request.Content is null
                    ? null
                    : await request.Content.ReadAsStringAsync(cancellationToken);
                LastClientIdHeader = request.Headers.TryGetValues("Client-ID", out var ids)
                    ? ids.FirstOrDefault()
                    : null;
                LastAuthorizationHeader = request.Headers.Authorization?.ToString();

                const string gamesJson = """
                    [
                      {
                        "id": 215206,
                        "name": "Silent Hill 2",
                        "slug": "silent-hill-2",
                        "first_release_date": 1728345600,
                        "cover": { "image_id": "co891v" }
                      }
                    ]
                    """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(gamesJson, Encoding.UTF8, "application/json")
                };
            }

            return new HttpResponseMessage(HttpStatusCode.NotFound);
        }
    }
}
