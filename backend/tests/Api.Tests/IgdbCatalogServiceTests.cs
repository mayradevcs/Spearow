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
        Assert.That(game.Genres, Is.EquivalentTo(new[] { "Aventura", "Puzzle" }));
        Assert.That(game.Platforms, Is.EquivalentTo(new[] { "PC", "PS5" }));
        Assert.That(game.TimeToBeatHastilyMinutes, Is.Null);
        Assert.That(game.TimeToBeatNormallyMinutes, Is.Null);
        Assert.That(game.TimeToBeatCompletelyMinutes, Is.Null);
        Assert.That(game.MainStoryMinutes, Is.Null);
        Assert.That(game.ExplorerMinutes, Is.Null);
        Assert.That(game.CompletionistMinutes, Is.Null);
        Assert.That(game.DurationSource, Is.Null);
        Assert.That(handler.TimeToBeatRequestCount, Is.EqualTo(0));
        Assert.That(game.Developer, Is.EqualTo("Bloober Team"));
        Assert.That(game.Summary, Does.Contain("James Sunderland"));
    }

    [Test]
    public async Task DiscoverByGenreAsync_UsesMultiQueryAndTimeToBeat_AndCachesResult()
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
        var first = await service.DiscoverByGenreAsync(CancellationToken.None);
        var cached = await service.DiscoverByGenreAsync(CancellationToken.None);

        Assert.That(handler.MultiQueryRequestCount, Is.EqualTo(1));
        Assert.That(handler.TimeToBeatRequestCount, Is.EqualTo(0));
        Assert.That(first.Count, Is.EqualTo(2));
        Assert.That(first[0].Slug, Is.EqualTo("rpg"));
        Assert.That(first[0].Games[0].Title, Is.EqualTo("Elden Ring"));
        Assert.That(first[0].Games[0].TimeToBeatHastilyMinutes, Is.Null);
        Assert.That(first[0].Games[0].TimeToBeatNormallyMinutes, Is.Null);
        Assert.That(first[0].Games[0].MainStoryMinutes, Is.Null);
        Assert.That(cached.Count, Is.EqualTo(2));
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
        Assert.That(handler.LastGamesBody, Does.Contain("platforms.id"));
        Assert.That(handler.LastClientIdHeader, Is.EqualTo("my-client-id"));
        Assert.That(handler.LastAuthorizationHeader, Is.EqualTo("Bearer fake-twitch-token"));
    }

    [Test]
    public void IgdbPlatformNormalizer_MapsCanonicalIds_DiscardsUnsupportedPlatforms_DeduplicatesAndOrders()
    {
        var result = IgdbPlatformNormalizer.NormalizeFromIds([170, 39, 34, 3, 137, 130, 7, 37, 6, 48, 167]);

        Assert.That(result, Is.EqualTo(new[] { "PC", "PS5", "PS4", "PS1", "Switch", "3DS" }));

        var onlyUnsupported = IgdbPlatformNormalizer.NormalizeFromIds([39, 34, 3, 170]);
        Assert.That(onlyUnsupported, Is.Empty);
    }

    [Test]
    public void IgdbPlatformNormalizer_MapsClassicConsolesToRetroWithoutDuplicates()
    {
        var retroOnly = IgdbPlatformNormalizer.NormalizeFromIds([19, 24, 29]);
        Assert.That(retroOnly, Is.EqualTo(new[] { "Retrô" }));

        var allRetroIds = IgdbPlatformNormalizer.NormalizeFromIds([18, 19, 4, 21, 5, 33, 22, 24, 64, 29, 32, 23, 52, 80]);
        Assert.That(allRetroIds, Is.EqualTo(new[] { "Retrô" }));

        var mixed = IgdbPlatformNormalizer.NormalizeFromIds([19, 6, 24, 167, 29]);
        Assert.That(mixed, Is.EqualTo(new[] { "PC", "PS5", "Retrô" }));
    }

    [Test]
    public async Task SearchAsync_FiltersUnsupportedPlatforms_MapsPlayStationToPs1AndSwitch_AndReturnsEmptyWhenNoneMatch()
    {
        var handler = new FakeIgdbHttpMessageHandler(customGamesJson: """
            [
              {
                "id": 9901,
                "name": "Retro Classic",
                "slug": "retro-classic",
                "first_release_date": 946684800,
                "cover": { "image_id": "co1111" },
                "genres": [{ "name": "Adventure" }],
                "platforms": [
                  { "id": 39, "name": "iOS" },
                  { "id": 34, "name": "Android" },
                  { "id": 3, "name": "Linux" },
                  { "id": 170, "name": "Google Stadia" },
                  { "id": 7, "name": "PlayStation" },
                  { "id": 130, "name": "Nintendo Switch" }
                ]
              },
              {
                "id": 9902,
                "name": "Mobile Only Game",
                "slug": "mobile-only-game",
                "first_release_date": 1609459200,
                "cover": { "image_id": "co2222" },
                "genres": [{ "name": "Puzzle" }],
                "platforms": [
                  { "id": 39, "name": "iOS" },
                  { "id": 34, "name": "Android" }
                ]
              }
            ]
            """);

        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var options = Options.Create(new IgdbOptions
        {
            ClientId = "test-client-id",
            ClientSecret = "test-client-secret"
        });

        var service = new IgdbCatalogService(httpClient, cache, options);
        var results = await service.SearchAsync("Retro", CancellationToken.None);

        Assert.That(results.Count, Is.EqualTo(2));
        Assert.That(results[0].Platforms, Is.EqualTo(new[] { "PS1", "Switch" }));
        Assert.That(results[1].Platforms, Is.Empty);
    }

    [Test]
    public async Task GetByIdsAsync_FetchesGamesAndTimeToBeat_CachesResults_AndOmitsSinglePlayer()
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
        var first = await service.GetByIdsAsync([215206, 215206, -1], CancellationToken.None);
        var cached = await service.GetByIdsAsync([215206], CancellationToken.None);

        Assert.That(handler.GamesRequestCount, Is.EqualTo(1));
        Assert.That(handler.TimeToBeatRequestCount, Is.EqualTo(0));
        Assert.That(handler.LastGamesBody, Does.Contain("where id = (215206);"));
        Assert.That(first.Count, Is.EqualTo(1));
        Assert.That(first[0].Developer, Is.EqualTo("Bloober Team"));
        Assert.That(first[0].TimeToBeatHastilyMinutes, Is.Null);
        Assert.That(first[0].TimeToBeatNormallyMinutes, Is.Null);
        Assert.That(first[0].MainStoryMinutes, Is.Null);
        Assert.That(first[0].GameModes ?? [], Does.Not.Contain("Single-player"));
        Assert.That(cached.Count, Is.EqualTo(1));
    }

    private sealed class FakeIgdbHttpMessageHandler(string? customGamesJson = null) : HttpMessageHandler
    {
        public int TokenRequestCount { get; private set; }
        public int GamesRequestCount { get; private set; }
        public int MultiQueryRequestCount { get; private set; }
        public int TimeToBeatRequestCount { get; private set; }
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

                var gamesJson = customGamesJson ?? """
                    [
                      {
                        "id": 215206,
                        "name": "Silent Hill 2",
                        "slug": "silent-hill-2",
                        "summary": "James Sunderland retorna à cidade enevoada de Silent Hill.",
                        "first_release_date": 1728345600,
                        "cover": { "image_id": "co891v" },
                        "genres": [{ "name": "Adventure" }, { "name": "Puzzle" }],
                        "platforms": [{ "id": 6, "name": "PC (Microsoft Windows)" }, { "id": 167, "name": "PlayStation 5" }],
                        "involved_companies": [{ "developer": true, "company": { "name": "Bloober Team" } }]
                      }
                    ]
                    """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(gamesJson, Encoding.UTF8, "application/json")
                };
            }

            if (url.EndsWith("/multiquery", StringComparison.OrdinalIgnoreCase))
            {
                MultiQueryRequestCount++;
                const string multiJson = """
                    [
                      {
                        "name": "rpg",
                        "result": [
                          {
                            "id": 119133,
                            "name": "Elden Ring",
                            "slug": "elden-ring",
                            "summary": "Explore as Terras Intermédias.",
                            "first_release_date": 1645747200,
                            "cover": { "image_id": "co4jni" },
                            "genres": [{ "name": "Role-playing (RPG)" }],
                            "platforms": [{ "id": 6, "name": "PC (Microsoft Windows)" }, { "id": 167, "name": "PlayStation 5" }],
                            "involved_companies": [{ "developer": true, "company": { "name": "FromSoftware" } }]
                          }
                        ]
                      },
                      {
                        "name": "aventura",
                        "result": [
                          {
                            "id": 215206,
                            "name": "Silent Hill 2",
                            "slug": "silent-hill-2",
                            "summary": "James Sunderland retorna à cidade enevoada de Silent Hill.",
                            "first_release_date": 1728345600,
                            "cover": { "image_id": "co891v" },
                            "genres": [{ "name": "Adventure" }],
                            "platforms": [{ "id": 167, "name": "PlayStation 5" }]
                          }
                        ]
                      }
                    ]
                    """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(multiJson, Encoding.UTF8, "application/json")
                };
            }

            if (url.EndsWith("/game_time_to_beats", StringComparison.OrdinalIgnoreCase))
            {
                TimeToBeatRequestCount++;
                const string ttbJson = """
                    [
                      { "game_id": 215206, "hastily": 57600, "normally": 68400, "completely": 111600 },
                      { "game_id": 119133, "hastily": 208800, "normally": 356400, "completely": 478800 }
                    ]
                    """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(ttbJson, Encoding.UTF8, "application/json")
                };
            }

            return new HttpResponseMessage(HttpStatusCode.NotFound);
        }
    }
}
