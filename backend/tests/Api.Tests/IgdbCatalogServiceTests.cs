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
        Assert.That(handler.PrimaryGamesRequestCount, Is.EqualTo(2));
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

        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("search \"Silent Hill  2\";"));
        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("platforms.id"));
        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("version_parent"));
        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("game_type"));
        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("where version_parent = null & game_type = (0, 8) & cover != null;"));
        Assert.That(handler.LastClientIdHeader, Is.EqualTo("my-client-id"));
        Assert.That(handler.LastAuthorizationHeader, Is.EqualTo("Bearer fake-twitch-token"));
    }

    [Test]
    public async Task DiscoverByGenreAsync_FiltersByVersionParentAndAllowedGameTypes()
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
        await service.DiscoverByGenreAsync(CancellationToken.None);

        Assert.That(handler.LastMultiQueryBody, Does.Contain("version_parent"));
        Assert.That(handler.LastMultiQueryBody, Does.Contain("game_type"));
        Assert.That(handler.LastMultiQueryBody, Does.Contain("version_parent = null & game_type = (0, 8)"));
    }

    [Test]
    public async Task SearchAsync_FiltersOutCommercialEditionSuffixesVersionParentsAndDisallowedTypes_WhileKeepingBaseAndRemake()
    {
        var handler = new FakeIgdbHttpMessageHandler(customGamesJson: """
            [
              {
                "id": 7346,
                "name": "The Legend of Zelda: Breath of the Wild",
                "slug": "the-legend-of-zelda-breath-of-the-wild",
                "first_release_date": 1488499200,
                "cover": { "image_id": "co3p2d" },
                "version_parent": null,
                "game_type": 0
              },
              {
                "id": 99001,
                "name": "The Legend of Zelda: Breath of the Wild - Limited Edition",
                "slug": "botw-limited-edition",
                "first_release_date": 1488499200,
                "cover": { "image_id": "co9901" },
                "version_parent": null,
                "game_type": 0
              },
              {
                "id": 99002,
                "name": "Elden Ring: Collector's Edition",
                "slug": "elden-ring-collectors-edition",
                "first_release_date": 1645747200,
                "cover": { "image_id": "co9902" },
                "version_parent": null,
                "game_type": 0
              },
              {
                "id": 99003,
                "name": "Dark Souls III (Deluxe Edition)",
                "slug": "dark-souls-iii-deluxe",
                "first_release_date": 1460419200,
                "cover": { "image_id": "co9903" },
                "version_parent": 11133,
                "game_type": 0
              },
              {
                "id": 26191,
                "name": "Uncharted: The Lost Legacy",
                "slug": "uncharted-the-lost-legacy",
                "first_release_date": 1503360000,
                "cover": { "image_id": "co1u4t" },
                "version_parent": null,
                "game_type": 4
              },
              {
                "id": 11165,
                "name": "Final Fantasy VII Remake",
                "slug": "final-fantasy-vii-remake",
                "first_release_date": 1586476800,
                "cover": { "image_id": "co1q1f" },
                "version_parent": null,
                "game_type": 8
              },
              {
                "id": 7331,
                "name": "The Last of Us Remastered",
                "slug": "the-last-of-us-remastered",
                "first_release_date": 1406592000,
                "cover": { "image_id": "co1r7f" },
                "version_parent": null,
                "game_type": 9
              },
              {
                "id": 99008,
                "name": "Persona 5 Royal",
                "slug": "persona-5-royal",
                "first_release_date": 1572480000,
                "cover": { "image_id": "co9908" },
                "version_parent": null,
                "game_type": 10
              },
              {
                "id": 99009,
                "name": "Bayonetta Switch Port",
                "slug": "bayonetta-switch-port",
                "first_release_date": 1518739200,
                "cover": { "image_id": "co9909" },
                "version_parent": null,
                "game_type": 11
              },
              {
                "id": 99004,
                "name": "Zelda Trilogy Bundle",
                "slug": "zelda-trilogy-bundle",
                "first_release_date": 1488499200,
                "cover": { "image_id": "co9904" },
                "version_parent": null,
                "game_type": 3
              },
              {
                "id": 99005,
                "name": "Skyrim Mod",
                "slug": "skyrim-mod",
                "first_release_date": 1488499200,
                "cover": { "image_id": "co9905" },
                "version_parent": null,
                "game_type": 5
              },
              {
                "id": 99006,
                "name": "Weapon Pack",
                "slug": "weapon-pack",
                "first_release_date": 1488499200,
                "cover": { "image_id": "co9906" },
                "version_parent": null,
                "game_type": 13
              },
              {
                "id": 99007,
                "name": "Next-Gen Update",
                "slug": "next-gen-update",
                "first_release_date": 1488499200,
                "cover": { "image_id": "co9907" },
                "version_parent": null,
                "game_type": 14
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
        var results = await service.SearchAsync("Zelda", CancellationToken.None);

        Assert.That(
            results.Select(r => r.Title).ToArray(),
            Is.EqualTo(new[]
            {
                "The Legend of Zelda: Breath of the Wild",
                "Final Fantasy VII Remake"
            }));
    }

    [Test]
    public async Task GetByIdsAsync_PreservesVersionParentIdAndGameTypeMetadata()
    {
        var handler = new FakeIgdbHttpMessageHandler(customGamesJson: """
            [
              {
                "id": 88001,
                "name": "The Legend of Zelda: Breath of the Wild - Limited Edition",
                "slug": "botw-limited-edition",
                "cover": { "image_id": "co9901" },
                "version_parent": 7346,
                "game_type": 0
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
        var results = await service.GetByIdsAsync([88001], CancellationToken.None);

        Assert.That(results, Has.Count.EqualTo(1));
        Assert.That(results[0].VersionParentId, Is.EqualTo(7346));
        Assert.That(results[0].GameType, Is.EqualTo(0));
    }

    [Test]
    public void IgdbPlatformNormalizer_MapsCanonicalIds_IncludingMobile_DiscardsUnsupportedPlatforms_DeduplicatesAndOrders()
    {
        var result = IgdbPlatformNormalizer.NormalizeFromIds([170, 39, 34, 3, 137, 130, 7, 37, 6, 48, 167]);

        Assert.That(result, Is.EqualTo(new[] { "PC", "PS5", "PS4", "PS1", "Switch", "3DS", "Mobile" }));

        var onlyUnsupported = IgdbPlatformNormalizer.NormalizeFromIds([3, 170]);
        Assert.That(onlyUnsupported, Is.Empty);

        var mobileOnly = IgdbPlatformNormalizer.NormalizeFromIds([34, 39]);
        Assert.That(mobileOnly, Is.EqualTo(new[] { "Mobile" }));

        Assert.That(IgdbPlatformNormalizer.NormalizeOptionalUserPlatform("Portátil"), Is.EqualTo("Portátil"));
        Assert.That(IgdbPlatformNormalizer.NormalizeOptionalUserPlatform("Portatil"), Is.EqualTo("Portátil"));
        Assert.That(IgdbPlatformNormalizer.NormalizeOptionalUserPlatform("Emulador"), Is.EqualTo("Emulador"));
        Assert.That(IgdbPlatformNormalizer.NormalizeOptionalUserPlatform("Android"), Is.EqualTo("Mobile"));
        Assert.That(IgdbPlatformNormalizer.NormalizeOptionalUserPlatform("iOS"), Is.EqualTo("Mobile"));
        Assert.That(IgdbPlatformNormalizer.NormalizeLabel("Portátil"), Is.Null);
        Assert.That(IgdbPlatformNormalizer.NormalizeLabel("Emulador"), Is.Null);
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
        Assert.That(results[0].Platforms, Is.EqualTo(new[] { "PS1", "Switch", "Mobile" }));
        Assert.That(results[1].Platforms, Is.EqualTo(new[] { "Mobile" }));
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

        Assert.That(handler.PrimaryGamesRequestCount, Is.EqualTo(1));
        Assert.That(handler.TimeToBeatRequestCount, Is.EqualTo(0));
        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("where id = (215206);"));
        Assert.That(first.Count, Is.EqualTo(1));
        Assert.That(first[0].Developer, Is.EqualTo("Bloober Team"));
        Assert.That(first[0].TimeToBeatHastilyMinutes, Is.Null);
        Assert.That(first[0].TimeToBeatNormallyMinutes, Is.Null);
        Assert.That(first[0].MainStoryMinutes, Is.Null);
        Assert.That(first[0].GameModes ?? [], Does.Not.Contain("Single-player"));
        Assert.That(cached.Count, Is.EqualTo(1));
    }

    [Test]
    public async Task SearchAsync_UsesSlimApicalypseFields_Limit30_20MinCache_AndDoesNotPoisonByIdCache()
    {
        var handler = new FakeIgdbHttpMessageHandler();
        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var options = Options.Create(new IgdbOptions
        {
            ClientId = "test-client-id",
            ClientSecret = "test-client-secret"
        });

        Assert.That(IgdbCatalogService.SearchCacheDuration, Is.EqualTo(TimeSpan.FromMinutes(20)));

        var service = new IgdbCatalogService(httpClient, cache, options);
        await service.SearchAsync("Silent Hill 2", CancellationToken.None);

        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("limit 30;"));
        Assert.That(handler.LastPrimaryGamesBody, Does.Not.Contain("limit 10;"));
        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("id, name, slug, summary, first_release_date, aggregated_rating, cover.image_id, genres.name, platforms.id, platforms.abbreviation, platforms.name, themes.name, involved_companies.company.name, involved_companies.developer, franchises.slug, franchises.name, franchise.slug, franchise.name, collections.slug, collections.name, collection.slug, collection.name, version_parent, game_type"));
        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("aggregated_rating"));
        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("themes.name"));
        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("platforms.name"));

        // Slim search must not populate ByIdCacheKeyPrefix; GetByIdsAsync must still fetch full GameFields
        var fullById = await service.GetByIdsAsync([215206], CancellationToken.None);
        Assert.That(handler.PrimaryGamesRequestCount, Is.EqualTo(2));
        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("summary"));
        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("involved_companies.company.name"));
        Assert.That(fullById, Has.Count.EqualTo(1));
        Assert.That(fullById[0].Developer, Is.EqualTo("Bloober Team"));
    }

    [Test]
    public async Task SearchAsync_NormalizesPlatformsFromAbbreviationFallback_WhenPlatformIdIsOmitted()
    {
        var handler = new FakeIgdbHttpMessageHandler(customGamesJson: """
            [
              {
                "id": 9903,
                "name": "Abbreviation Game",
                "slug": "abbreviation-game",
                "first_release_date": 1700000000,
                "cover": { "image_id": "co3333" },
                "genres": [{ "name": "Adventure" }],
                "platforms": [
                  { "abbreviation": "PC" },
                  { "abbreviation": "PS5" }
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
        var results = await service.SearchAsync("Abbreviation", CancellationToken.None);

        Assert.That(results, Has.Count.EqualTo(1));
        Assert.That(results[0].Platforms, Is.EqualTo(new[] { "PC", "PS5" }));
    }

    [Test]
    public async Task SearchAsync_DeduplicatesSameTitleReleases_PreferringOriginalMainGame_WithoutHidingFranchiseEntries()
    {
        const string json = """
            [
              {
                "id": 99552,
                "name": "God of War II",
                "slug": "god-of-war-ii--1",
                "first_release_date": 1258416000,
                "game_type": 9,
                "cover": { "image_id": "gow2_ps3" },
                "platforms": [{ "id": 9, "abbreviation": "PS3" }]
              },
              {
                "id": 552,
                "name": "God of War II",
                "slug": "god-of-war-ii",
                "first_release_date": 1173744000,
                "game_type": 0,
                "cover": { "image_id": "gow2_ps2" },
                "platforms": [{ "id": 8, "abbreviation": "PS2" }]
              },
              {
                "id": 554,
                "name": "God of War: Chains of Olympus",
                "slug": "god-of-war-chains-of-olympus",
                "first_release_date": 1204588800,
                "game_type": 0,
                "cover": { "image_id": "gow_coo" }
              },
              {
                "id": 555,
                "name": "God of War: Ghost of Sparta",
                "slug": "god-of-war-ghost-of-sparta",
                "first_release_date": 1288656000,
                "game_type": 0,
                "cover": { "image_id": "gow_gos" }
              },
              {
                "id": 556,
                "name": "God of War: Ascension",
                "slug": "god-of-war-ascension",
                "first_release_date": 1363046400,
                "game_type": 0,
                "cover": { "image_id": "gow_asc" }
              },
              {
                "id": 112875,
                "name": "God of War Ragnarök",
                "slug": "god-of-war-ragnarok",
                "first_release_date": 1667952000,
                "game_type": 0,
                "cover": { "image_id": "gow_rag" }
              }
            ]
            """;

        using var handler = new FakeIgdbHttpMessageHandler(json);
        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var options = Options.Create(new IgdbOptions
        {
            ClientId = "test-client-id",
            ClientSecret = "test-client-secret"
        });

        var service = new IgdbCatalogService(httpClient, cache, options);
        var results = await service.SearchAsync("god of war", CancellationToken.None);

        Assert.That(results, Has.Count.EqualTo(5));
        var gow2Results = results.Where(r => r.Title == "God of War II").ToList();
        Assert.That(gow2Results, Has.Count.EqualTo(1));
        Assert.That(gow2Results[0].IgdbId, Is.EqualTo(552));
        Assert.That(gow2Results[0].ReleaseYear, Is.EqualTo(2007));
        Assert.That(results.Any(r => r.Title == "God of War: Chains of Olympus"), Is.True);
        Assert.That(results.Any(r => r.Title == "God of War: Ghost of Sparta"), Is.True);
        Assert.That(results.Any(r => r.Title == "God of War: Ascension"), Is.True);
        Assert.That(results.Any(r => r.Title == "God of War Ragnarök"), Is.True);
    }

    [Test]
    public async Task SearchAsync_ResidentEvil_RemovesRemastersAndPorts_WhileKeepingRemakesAndDistinctEntries()
    {
        const string json = """
            [
              {
                "id": 974,
                "name": "Resident Evil 2",
                "slug": "resident-evil-2",
                "first_release_date": 885340800,
                "game_type": 0,
                "cover": { "image_id": "re2_1998" }
              },
              {
                "id": 19686,
                "name": "Resident Evil 2",
                "slug": "resident-evil-2--1",
                "first_release_date": 1548374400,
                "game_type": 8,
                "cover": { "image_id": "re2_2019" }
              },
              {
                "id": 976,
                "name": "Resident Evil 4",
                "slug": "resident-evil-4",
                "first_release_date": 1105401600,
                "game_type": 0,
                "cover": { "image_id": "re4_2005" }
              },
              {
                "id": 135400,
                "name": "Resident Evil 4",
                "slug": "resident-evil-4--2",
                "first_release_date": 1679616000,
                "game_type": 8,
                "cover": { "image_id": "re4_2023" }
              },
              {
                "id": 99010,
                "name": "Resident Evil HD Remaster",
                "slug": "resident-evil-hd-remaster",
                "first_release_date": 1421712000,
                "game_type": 9,
                "cover": { "image_id": "re1_remaster" }
              },
              {
                "id": 99011,
                "name": "Resident Evil 4 Ultimate HD Edition",
                "slug": "resident-evil-4-port",
                "first_release_date": 1393545600,
                "game_type": 11,
                "cover": { "image_id": "re4_port" }
              },
              {
                "id": 115289,
                "name": "Resident Evil Village",
                "slug": "resident-evil-village",
                "first_release_date": 1620345600,
                "game_type": 0,
                "cover": { "image_id": "re8" }
              }
            ]
            """;

        using var handler = new FakeIgdbHttpMessageHandler(json);
        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var options = Options.Create(new IgdbOptions
        {
            ClientId = "test-client-id",
            ClientSecret = "test-client-secret"
        });

        var service = new IgdbCatalogService(httpClient, cache, options);
        var results = await service.SearchAsync("resident evil", CancellationToken.None);

        Assert.That(results.Select(r => (r.IgdbId, r.Title, r.ReleaseYear)).ToArray(), Is.EqualTo(new[]
        {
            (974, "Resident Evil 2", (int?)1998),
            (19686, "Resident Evil 2", (int?)2019),
            (976, "Resident Evil 4", (int?)2005),
            (135400, "Resident Evil 4", (int?)2023),
            (115289, "Resident Evil Village", (int?)2021)
        }));
    }

    [Test]
    public async Task SearchAsync_ParsesFutureFirstReleaseDate_AndMarksIsUnreleasedTrue()
    {
        var futureUnix = new DateTimeOffset(2027, 10, 15, 0, 0, 0, TimeSpan.Zero).ToUnixTimeSeconds();
        var json = $$"""
            [
              {
                "id": 555001,
                "name": "Horizon Future",
                "slug": "horizon-future",
                "first_release_date": {{futureUnix}},
                "game_type": 0,
                "cover": { "image_id": "co_fut" }
              }
            ]
            """;

        using var handler = new FakeIgdbHttpMessageHandler(json);
        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var options = Options.Create(new IgdbOptions
        {
            ClientId = "test-client-id",
            ClientSecret = "test-client-secret"
        });

        var service = new IgdbCatalogService(httpClient, cache, options);
        var results = await service.SearchAsync("Horizon Future", CancellationToken.None);

        Assert.That(results, Has.Count.EqualTo(1));
        Assert.That(results[0].ReleaseYear, Is.EqualTo(2027));
        Assert.That(results[0].FirstReleaseDate, Is.EqualTo(DateTimeOffset.FromUnixTimeSeconds(futureUnix)));
        Assert.That(results[0].IsUnreleased, Is.True);
    }

    [Test]
    public void IgdbSearchQueryParser_ParsesRemakeAndRemasterIntents_AndCleansQuery()
    {
        var remake = IgdbSearchQueryParser.Parse("resident evil 3 remake");
        Assert.That(remake.CleanedTerm, Is.EqualTo("resident evil 3"));
        Assert.That(remake.HasRemakeIntent, Is.True);
        Assert.That(remake.HasRemasterIntent, Is.False);

        var remastered = IgdbSearchQueryParser.Parse("The Last of Us Part II: Remastered");
        Assert.That(remastered.CleanedTerm, Is.EqualTo("The Last of Us Part II"));
        Assert.That(remastered.HasRemakeIntent, Is.False);
        Assert.That(remastered.HasRemasterIntent, Is.True);

        var remasterBrackets = IgdbSearchQueryParser.Parse("Marvel's Spider-Man (Remaster)");
        Assert.That(remasterBrackets.CleanedTerm, Is.EqualTo("Marvel's Spider-Man"));
        Assert.That(remasterBrackets.HasRemasterIntent, Is.True);

        var onlyModifier = IgdbSearchQueryParser.Parse("remake");
        Assert.That(onlyModifier.CleanedTerm, Is.EqualTo("remake"));
        Assert.That(onlyModifier.HasRemakeIntent, Is.True);

        var normal = IgdbSearchQueryParser.Parse("Silent \"Hill\" \\ 2");
        Assert.That(normal.CleanedTerm, Is.EqualTo("Silent \"Hill\" \\ 2"));
        Assert.That(normal.HasRemakeIntent, Is.False);
        Assert.That(normal.HasRemasterIntent, Is.False);
    }

    [Test]
    public async Task SearchAsync_RemakeQuery_StripsModifier_KeepsAllowedFilter_AndPrioritizesRemake()
    {
        const string gamesJson = """
            [
              {
                "id": 975,
                "name": "Resident Evil 3: Nemesis",
                "slug": "resident-evil-3-nemesis",
                "first_release_date": 938044800,
                "game_type": 0,
                "cover": { "image_id": "re3_1999" },
                "platforms": [{ "id": 7 }]
              },
              {
                "id": 127029,
                "name": "Resident Evil 3",
                "slug": "resident-evil-3--1",
                "first_release_date": 1585872000,
                "game_type": 8,
                "cover": { "image_id": "re3_2020" },
                "platforms": [{ "id": 6 }, { "id": 48 }]
              }
            ]
            """;

        using var handler = new FakeIgdbHttpMessageHandler(customGamesJson: gamesJson);
        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var options = Options.Create(new IgdbOptions { ClientId = "test-id", ClientSecret = "test-secret" });

        var service = new IgdbCatalogService(httpClient, cache, options);
        var results = await service.SearchAsync("resident evil 3 remake", CancellationToken.None);

        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("search \"resident evil 3\";"));
        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("where version_parent = null & game_type = (0, 8) & cover != null;"));
        Assert.That(results, Has.Count.EqualTo(2));
        Assert.That(results[0].IgdbId, Is.EqualTo(127029));
        Assert.That(results[0].Title, Is.EqualTo("Resident Evil 3"));
        Assert.That(results[0].ReleaseYear, Is.EqualTo(2020));
        Assert.That(results[1].IgdbId, Is.EqualTo(975));
    }

    [Test]
    public async Task SearchAsync_RemasteredQuery_ReturnsSingleBaseCardWithMergedChildPlatforms()
    {
        const string gamesJson = """
            [
              {
                "id": 26192,
                "name": "The Last of Us Part II",
                "slug": "the-last-of-us-part-ii",
                "first_release_date": 1592524800,
                "game_type": 0,
                "cover": { "image_id": "tlou2" },
                "platforms": [{ "id": 48 }]
              }
            ]
            """;

        const string childJson = """
            [
              {
                "id": 279660,
                "game_type": 9,
                "version_parent": 26192,
                "platforms": [{ "id": 167 }, { "id": 6 }]
              }
            ]
            """;

        using var handler = new FakeIgdbHttpMessageHandler(customGamesJson: gamesJson, customChildPlatformsJson: childJson);
        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var options = Options.Create(new IgdbOptions { ClientId = "test-id", ClientSecret = "test-secret" });

        var service = new IgdbCatalogService(httpClient, cache, options);
        var results = await service.SearchAsync("The Last of Us Part II Remastered", CancellationToken.None);

        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("search \"The Last of Us Part II\";"));
        Assert.That(handler.ChildPlatformsRequestCount, Is.EqualTo(1));
        Assert.That(results, Has.Count.EqualTo(1));
        Assert.That(results[0].IgdbId, Is.EqualTo(26192));
        Assert.That(results[0].Platforms, Is.EqualTo(new[] { "PC", "PS5", "PS4" }));
    }

    [Test]
    public async Task SearchAsync_RemasterFallback_ResolvesChildRemasterToBaseGameWithAggregatedPlatforms()
    {
        using var handler = new FakeIgdbHttpMessageHandler(
            customResponder: body =>
            {
                if (body.Contains("where version_parent = null & game_type = (0, 8)", StringComparison.Ordinal))
                {
                    return "[]";
                }

                if (body.Contains("where game_type = (9, 10, 11) & (version_parent != null | parent_game != null)", StringComparison.Ordinal))
                {
                    return """
                        [
                          { "id": 199000, "game_type": 9, "version_parent": 19565, "parent_game": null }
                        ]
                        """;
                }

                if (body.Contains("where id = (19565);", StringComparison.Ordinal))
                {
                    return """
                        [
                          {
                            "id": 19565,
                            "name": "Marvel's Spider-Man",
                            "slug": "marvels-spider-man",
                            "first_release_date": 1536278400,
                            "game_type": 0,
                            "cover": { "image_id": "sm2018" },
                            "platforms": [{ "id": 48 }]
                          }
                        ]
                        """;
                }

                if (body.Contains("game_type = (9, 10, 11)", StringComparison.Ordinal))
                {
                    return """
                        [
                          { "id": 199000, "game_type": 9, "version_parent": 19565, "platforms": [{ "id": 6 }, { "id": 167 }] }
                        ]
                        """;
                }

                return "[]";
            });

        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var options = Options.Create(new IgdbOptions { ClientId = "test-id", ClientSecret = "test-secret" });

        var service = new IgdbCatalogService(httpClient, cache, options);
        var results = await service.SearchAsync("Marvel's Spider-Man Remastered", CancellationToken.None);

        Assert.That(results, Has.Count.EqualTo(1));
        Assert.That(results[0].IgdbId, Is.EqualTo(19565));
        Assert.That(results[0].Title, Is.EqualTo("Marvel's Spider-Man"));
        Assert.That(results[0].Platforms, Is.EqualTo(new[] { "PC", "PS5", "PS4" }));
    }

    [Test]
    public async Task GetByIdsAsync_MergesChildRemasterAndPortPlatforms_IncludingMobile_AndIgnoresNonChildTypes()
    {
        const string gamesJson = """
            [
              {
                "id": 19565,
                "name": "Marvel's Spider-Man",
                "slug": "marvels-spider-man",
                "first_release_date": 1536278400,
                "game_type": 0,
                "cover": { "image_id": "sm2018" },
                "platforms": [{ "id": 48, "abbreviation": "PS4" }]
              }
            ]
            """;

        const string childJson = """
            [
              {
                "id": 200001,
                "game_type": 9,
                "version_parent": 19565,
                "platforms": [{ "id": 167, "abbreviation": "PS5" }, { "id": 39, "name": "iOS" }]
              },
              {
                "id": 200002,
                "game_type": 11,
                "parent_game": 19565,
                "platforms": [{ "id": 6, "abbreviation": "PC" }, { "id": 34, "name": "Android" }]
              },
              {
                "id": 200003,
                "game_type": 8,
                "parent_game": 19565,
                "platforms": [{ "id": 130, "abbreviation": "Switch" }]
              }
            ]
            """;

        using var handler = new FakeIgdbHttpMessageHandler(customGamesJson: gamesJson, customChildPlatformsJson: childJson);
        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var options = Options.Create(new IgdbOptions { ClientId = "test-id", ClientSecret = "test-secret" });

        var service = new IgdbCatalogService(httpClient, cache, options);
        var results = await service.GetByIdsAsync([19565], CancellationToken.None);

        Assert.That(results, Has.Count.EqualTo(1));
        Assert.That(results[0].Platforms, Is.EqualTo(new[] { "PC", "PS5", "PS4", "Mobile" }));
    }

    [Test]
    public async Task SearchAsync_MapsAggregatedRatingAndFranchiseFallbacks_AndReturnsNullWhenAbsent()
    {
        const string gamesJson = """
            [
              {
                "id": 73,
                "name": "Mass Effect",
                "slug": "mass-effect",
                "summary": "Commander Shepard faces the Reapers.",
                "first_release_date": 1195516800,
                "aggregated_rating": 88.6,
                "cover": { "image_id": "co1234" },
                "genres": [{ "name": "Role-playing (RPG)" }],
                "themes": [{ "name": "Science fiction" }],
                "platforms": [{ "id": 6, "abbreviation": "PC", "name": "PC (Microsoft Windows)" }],
                "involved_companies": [{ "developer": true, "company": { "name": "BioWare" } }],
                "franchise": { "slug": "mass-effect", "name": "Mass Effect" }
              },
              {
                "id": 12517,
                "name": "Undertale",
                "slug": "undertale",
                "summary": "The RPG game where you don't have to destroy anyone.",
                "first_release_date": 1442275200,
                "aggregated_rating": null,
                "cover": { "image_id": "co5678" },
                "genres": [{ "name": "Role-playing (RPG)" }],
                "themes": [{ "name": "Fantasy" }],
                "platforms": [{ "id": 6, "abbreviation": "PC", "name": "PC (Microsoft Windows)" }],
                "involved_companies": [{ "developer": true, "company": { "name": "tobyfox" } }]
              }
            ]
            """;

        using var handler = new FakeIgdbHttpMessageHandler(customGamesJson: gamesJson);
        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var options = Options.Create(new IgdbOptions { ClientId = "test-id", ClientSecret = "test-secret" });

        var service = new IgdbCatalogService(httpClient, cache, options);
        var results = await service.SearchAsync("mass", CancellationToken.None);

        Assert.That(results, Has.Count.EqualTo(2));

        var massEffect = results.Single(g => g.IgdbId == 73);
        Assert.That(massEffect.CriticRating, Is.EqualTo(89));
        Assert.That(massEffect.FranchiseName, Is.EqualTo("Mass Effect"));
        Assert.That(massEffect.CollectionName, Is.EqualTo("Mass Effect"));
        Assert.That(massEffect.Developer, Is.EqualTo("BioWare"));

        var undertale = results.Single(g => g.IgdbId == 12517);
        Assert.That(undertale.CriticRating, Is.Null);
        Assert.That(undertale.FranchiseName, Is.Null);
        Assert.That(undertale.CollectionName, Is.Null);

        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("aggregated_rating"));
        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("franchises.name"));
        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("franchise.name"));
        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("collections.name"));
        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("platforms.name"));
        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("genres.name"));
        Assert.That(handler.LastPrimaryGamesBody, Does.Contain("themes.name"));
    }

    private sealed class FakeIgdbHttpMessageHandler(
        string? customGamesJson = null,
        string? customChildPlatformsJson = null,
        Func<string, string>? customResponder = null) : HttpMessageHandler
    {
        public int TokenRequestCount { get; private set; }
        public int PrimaryGamesRequestCount { get; private set; }
        public int ChildPlatformsRequestCount { get; private set; }
        public int MultiQueryRequestCount { get; private set; }
        public int TimeToBeatRequestCount { get; private set; }
        public string? LastPrimaryGamesBody { get; private set; }
        public string? LastChildPlatformsBody { get; private set; }
        public string? LastMultiQueryBody { get; private set; }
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
                var body = request.Content is null
                    ? string.Empty
                    : await request.Content.ReadAsStringAsync(cancellationToken);

                LastClientIdHeader = request.Headers.TryGetValues("Client-ID", out var ids)
                    ? ids.FirstOrDefault()
                    : null;
                LastAuthorizationHeader = request.Headers.Authorization?.ToString();

                if (customResponder is not null)
                {
                    if (body.Contains("where (version_parent =", StringComparison.Ordinal))
                    {
                        ChildPlatformsRequestCount++;
                        LastChildPlatformsBody = body;
                    }
                    else
                    {
                        PrimaryGamesRequestCount++;
                        LastPrimaryGamesBody = body;
                    }

                    return new HttpResponseMessage(HttpStatusCode.OK)
                    {
                        Content = new StringContent(customResponder(body), Encoding.UTF8, "application/json")
                    };
                }

                if (body.Contains("where (version_parent =", StringComparison.Ordinal))
                {
                    ChildPlatformsRequestCount++;
                    LastChildPlatformsBody = body;
                    return new HttpResponseMessage(HttpStatusCode.OK)
                    {
                        Content = new StringContent(customChildPlatformsJson ?? "[]", Encoding.UTF8, "application/json")
                    };
                }

                PrimaryGamesRequestCount++;
                LastPrimaryGamesBody = body;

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
                LastMultiQueryBody = request.Content is null
                    ? null
                    : await request.Content.ReadAsStringAsync(cancellationToken);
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
