using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using Api.Features.Games;
using Api.Features.Sessions;
using Api.Features.Shelf;
using Application.Abstractions;
using Application.Contracts;
using Domain.Entities;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Durations;
using Infrastructure.ExternalApis.Igdb;
using Infrastructure.Persistence.Seed;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public class HybridDurationCatalogTests
{
    private const string TestJwtSecret = "spearow-super-secret-jwt-signing-key-at-least-32-bytes!";

    [Test]
    public async Task SeedImporter_ImportsQuotedCsvRows_IsIdempotent_AndSkipsWhenMissing()
    {
        await using var connection = new SqliteConnection("DataSource=:memory:");
        await connection.OpenAsync();

        var dbOptions = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite(connection)
            .Options;

        await using var db = new AppDbContext(dbOptions);
        await db.Database.MigrateAsync();

        var tempCsv = Path.Combine(Path.GetTempPath(), $"spearow-seed-{Guid.NewGuid():N}.csv");
        try
        {
            await File.WriteAllTextAsync(tempCsv, """
                title,normalized_title,developer,release_year,main_story_minutes,explorer_minutes,completionist_minutes
                "The Witcher 3: Wild Hunt, Complete Edition",the witcher 3 wild hunt complete edition,"CD PROJEKT RED, Spokko",2015,3060,6180,10380
                "Hollow Knight",hollow knight,Team Cherry,2017,1620,2460,3840
                """, Encoding.UTF8);

            var importer = new DurationCatalogSeedImporter(
                db,
                Options.Create(new CatalogSeedOptions { CsvPath = tempCsv }),
                NullLogger<DurationCatalogSeedImporter>.Instance);

            var importedFirst = await importer.ImportAsync();
            var importedSecond = await importer.ImportAsync();

            Assert.That(importedFirst, Is.EqualTo(2));
            Assert.That(importedSecond, Is.EqualTo(0));
            Assert.That(await db.DurationCatalogEntries.CountAsync(), Is.EqualTo(2));

            var witcher = await db.DurationCatalogEntries
                .AsNoTracking()
                .SingleAsync(e => e.NormalizedTitle == "the witcher 3 wild hunt complete edition");
            Assert.That(witcher.OriginalTitle, Is.EqualTo("The Witcher 3: Wild Hunt, Complete Edition"));
            Assert.That(witcher.Developer, Is.EqualTo("CD PROJEKT RED, Spokko"));
            Assert.That(witcher.MainStoryMinutes, Is.EqualTo(3060));
            Assert.That(witcher.ExplorerMinutes, Is.EqualTo(6180));
            Assert.That(witcher.CompletionistMinutes, Is.EqualTo(10380));
        }
        finally
        {
            if (File.Exists(tempCsv)) File.Delete(tempCsv);
        }

        await using var missingDbConnection = new SqliteConnection("DataSource=:memory:");
        await missingDbConnection.OpenAsync();
        await using var missingDb = new AppDbContext(
            new DbContextOptionsBuilder<AppDbContext>().UseSqlite(missingDbConnection).Options);
        await missingDb.Database.MigrateAsync();

        var missingImporter = new DurationCatalogSeedImporter(
            missingDb,
            Options.Create(new CatalogSeedOptions { CsvPath = "/tmp/nonexistent-spearow-seed.csv" }),
            NullLogger<DurationCatalogSeedImporter>.Instance);

        var importedMissing = await missingImporter.ImportAsync(
            baseDirectory: "/tmp/nonexistent-spearow-base-dir");
        Assert.That(importedMissing, Is.EqualTo(0));
    }

    [Test]
    public async Task SeedDurationProvider_MatchesNormalizedTitle_AndBreaksTiesByReleaseYearAndDeveloper()
    {
        await using var connection = new SqliteConnection("DataSource=:memory:");
        await connection.OpenAsync();

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite(connection)
            .Options;

        await using var db = new AppDbContext(options);
        await db.Database.MigrateAsync();

        db.DurationCatalogEntries.AddRange(
            DurationCatalogEntry.Create("Silent Hill 2", "silent hill 2", "Konami Computer Entertainment Tokyo", 2001, 480, 600, 900),
            DurationCatalogEntry.Create("Silent Hill 2", "silent hill 2", "Bloober Team", 2024, 960, 1140, 1860));
        await db.SaveChangesAsync();

        var provider = new SeedDurationProvider(db);

        var remakeEstimate = await provider.ResolveAsync(215206, "Silent Hill 2", 2023, "Bloober Team SA");
        Assert.That(remakeEstimate, Is.Not.Null);
        Assert.That(remakeEstimate!.Source, Is.EqualTo("seed"));
        Assert.That(remakeEstimate.MainStoryMinutes, Is.EqualTo(960));
        Assert.That(remakeEstimate.ExplorerMinutes, Is.EqualTo(1140));
        Assert.That(remakeEstimate.CompletionistMinutes, Is.EqualTo(1860));

        var originalEstimate = await provider.ResolveAsync(480, "Silent Hill 2!", 2001, "Konami");
        Assert.That(originalEstimate, Is.Not.Null);
        Assert.That(originalEstimate!.MainStoryMinutes, Is.EqualTo(480));
    }

    [Test]
    public async Task CompositeGameDurationProvider_FallsBackToIgdbTimeToBeat_AndHandlesErrorsGracefully()
    {
        await using var connection = new SqliteConnection("DataSource=:memory:");
        await connection.OpenAsync();

        var dbOptions = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite(connection)
            .Options;

        await using var db = new AppDbContext(dbOptions);
        await db.Database.MigrateAsync();

        db.DurationCatalogEntries.Add(
            DurationCatalogEntry.Create("Hollow Knight", "hollow knight", "Team Cherry", 2017, 1620, 2460, 3840));
        await db.SaveChangesAsync();

        var handler = new FakeTimeToBeatHandler();
        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var igdbOptions = Options.Create(new IgdbOptions
        {
            ClientId = "test-client",
            ClientSecret = "test-secret"
        });

        var catalogService = new IgdbCatalogService(httpClient, cache, igdbOptions);
        var seedProvider = new SeedDurationProvider(db);
        var igdbProvider = new IgdbTimeToBeatProvider(
            httpClient,
            catalogService,
            igdbOptions,
            NullLogger<IgdbTimeToBeatProvider>.Instance);
        var composite = new CompositeGameDurationProvider(seedProvider, igdbProvider);

        // 1. Seed hit must NOT call IGDB
        var fromSeed = await composite.ResolveAsync(14593, "Hollow Knight", 2017, "Team Cherry");
        Assert.That(fromSeed, Is.Not.Null);
        Assert.That(fromSeed!.Source, Is.EqualTo("seed"));
        Assert.That(fromSeed.MainStoryMinutes, Is.EqualTo(1620));
        Assert.That(handler.TimeToBeatRequests, Is.EqualTo(0));

        // 2. Seed miss falls back to IGDB /v4/game_time_to_beats
        var fromIgdb = await composite.ResolveAsync(999001, "Unknown Indie Gem", 2025, "Indie Dev");
        Assert.That(fromIgdb, Is.Not.Null);
        Assert.That(fromIgdb!.Source, Is.EqualTo("igdb"));
        Assert.That(fromIgdb.MainStoryMinutes, Is.EqualTo(1140));
        Assert.That(fromIgdb.ExplorerMinutes, Is.Null);
        Assert.That(fromIgdb.CompletionistMinutes, Is.EqualTo(1860));
        Assert.That(handler.TimeToBeatRequests, Is.EqualTo(1));
        Assert.That(handler.TokenRequests, Is.EqualTo(1));
        Assert.That(handler.LastTimeToBeatBody, Does.Contain("where game_id = 999001 & count > 0;"));

        // 3. Cached token is reused on subsequent call, and HTTP failure returns null safely
        handler.SimulateServerError = true;
        var failedCall = await composite.ResolveAsync(999002, "Another Missing Game", 2025, null);
        Assert.That(failedCall, Is.Null);
        Assert.That(handler.TokenRequests, Is.EqualTo(1));
    }

    [Test]
    public async Task IgdbTimeToBeatProvider_NeverMapsHastilyToMainStory_AndMapsNormallyAndCompletely()
    {
        var handler = new FakeTimeToBeatHandler
        {
            CustomTimeToBeatJson = """
                [
                  { "game_id": 999003, "hastily": 36000, "normally": null, "completely": 72000, "count": 5 }
                ]
                """
        };
        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var igdbOptions = Options.Create(new IgdbOptions
        {
            ClientId = "test-client",
            ClientSecret = "test-secret"
        });

        var catalogService = new IgdbCatalogService(httpClient, cache, igdbOptions);
        var igdbProvider = new IgdbTimeToBeatProvider(
            httpClient,
            catalogService,
            igdbOptions,
            NullLogger<IgdbTimeToBeatProvider>.Instance);

        var estimate = await igdbProvider.ResolveAsync(999003, "Test Game", 2025, null);

        Assert.That(estimate, Is.Not.Null);
        Assert.That(estimate!.MainStoryMinutes, Is.Null);
        Assert.That(estimate.ExplorerMinutes, Is.Null);
        Assert.That(estimate.CompletionistMinutes, Is.EqualTo(1200));
        Assert.That(estimate.Source, Is.EqualTo("igdb"));
        Assert.That(handler.LastTimeToBeatBody, Does.Not.Contain("hastily"));
    }

    [Test]
    public async Task SearchAndDiscoverEndpoints_EnrichDurationsViaCompositeProvider_WithoutExposingHastily()
    {
        await using var connection = new SqliteConnection("DataSource=:memory:");
        await connection.OpenAsync();

        await using var factory = new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder =>
            {
                builder.UseEnvironment("Testing");
                builder.UseSetting("Jwt:Secret", TestJwtSecret);
                builder.UseSetting("Jwt:Issuer", "spearow-test");
                builder.UseSetting("Jwt:Audience", "spearow-api");

                builder.ConfigureServices(services =>
                {
                    var dbDescriptor = services.SingleOrDefault(
                        d => d.ServiceType == typeof(DbContextOptions<AppDbContext>));
                    if (dbDescriptor is not null) services.Remove(dbDescriptor);

                    services.AddDbContext<AppDbContext>(opt => opt.UseSqlite(connection));

                    var catalogDescriptor = services.SingleOrDefault(
                        d => d.ServiceType == typeof(IGameCatalogProvider));
                    if (catalogDescriptor is not null) services.Remove(catalogDescriptor);

                    services.AddSingleton<IGameCatalogProvider, FakeSpiderManCatalogProvider>();
                });
            });

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.DurationCatalogEntries.Add(
                DurationCatalogEntry.Create(
                    "Marvel's Spider-Man",
                    "marvel s spider man",
                    "Insomniac Games",
                    2018,
                    990,
                    1440,
                    1920));
            await db.SaveChangesAsync();
        }

        var client = factory.CreateClient();

        var searchResp = await client.GetAsync("/api/games/search?q=Spider-Man");
        Assert.That(searchResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var searchPayload = await searchResp.Content.ReadFromJsonAsync<SearchGames.Response>();
        Assert.That(searchPayload, Is.Not.Null);
        var spiderManSearch = searchPayload!.Items.Single(g => g.IgdbId == 19560);
        Assert.That(spiderManSearch.MainStoryMinutes, Is.EqualTo(990));
        Assert.That(spiderManSearch.ExplorerMinutes, Is.EqualTo(1440));
        Assert.That(spiderManSearch.CompletionistMinutes, Is.EqualTo(1920));
        Assert.That(spiderManSearch.DurationSource, Is.EqualTo("seed"));
        Assert.That(spiderManSearch.TimeToBeatHastilyMinutes, Is.Null);
        Assert.That(spiderManSearch.TimeToBeatNormallyMinutes, Is.Null);
        Assert.That(spiderManSearch.TimeToBeatCompletelyMinutes, Is.Null);

        var discoverResp = await client.GetAsync("/api/games/discover");
        Assert.That(discoverResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var discoverPayload = await discoverResp.Content.ReadFromJsonAsync<DiscoverGames.Response>();
        Assert.That(discoverPayload, Is.Not.Null);
        var spiderManDiscover = discoverPayload!.Sections
            .SelectMany(s => s.Games)
            .Single(g => g.IgdbId == 19560);
        Assert.That(spiderManDiscover.MainStoryMinutes, Is.EqualTo(990));
        Assert.That(spiderManDiscover.ExplorerMinutes, Is.EqualTo(1440));
        Assert.That(spiderManDiscover.CompletionistMinutes, Is.EqualTo(1920));
        Assert.That(spiderManDiscover.DurationSource, Is.EqualTo("seed"));
        Assert.That(spiderManDiscover.TimeToBeatHastilyMinutes, Is.Null);
    }

    [Test]
    public async Task InvalidateLegacyDurationCacheSql_ResetsNonManualGames_AndPreservesManualOverrides()
    {
        await using var connection = new SqliteConnection("DataSource=:memory:");
        await connection.OpenAsync();

        var dbOptions = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite(connection)
            .Options;

        await using var db = new AppDbContext(dbOptions);
        await db.Database.MigrateAsync();

        var igdbGame = Game.Create(
            19560,
            "Marvel's Spider-Man",
            "marvels-spider-man",
            null,
            2018,
            ["Aventura"],
            ["PS4"],
            timeToBeatHastilyMinutes: 900,
            timeToBeatNormallyMinutes: 1500,
            timeToBeatCompletelyMinutes: 2520,
            developer: "Insomniac Games");
        igdbGame.ApplySyncedDurations(null, 1500, 2520, "igdb", DateTimeOffset.UtcNow);

        var manualGame = Game.Create(
            999111,
            "Manual Override Game",
            "manual-override-game",
            null,
            2020,
            ["RPG"],
            ["PC"]);
        manualGame.SetManualDurations(1200, 1800, 2400, DateTimeOffset.UtcNow);

        db.Games.AddRange(igdbGame, manualGame);
        await db.SaveChangesAsync();

        await db.Database.ExecuteSqlRawAsync("""
            UPDATE "Games"
            SET "DurationSyncedAtUtc" = NULL,
                "MainStoryMinutes" = NULL,
                "ExplorerMinutes" = NULL,
                "CompletionistMinutes" = NULL,
                "DurationSource" = NULL,
                "TimeToBeatHastilyMinutes" = NULL,
                "TimeToBeatNormallyMinutes" = NULL,
                "TimeToBeatCompletelyMinutes" = NULL
            WHERE "DurationSource" IS DISTINCT FROM 'manual';
            """);

        db.ChangeTracker.Clear();

        var refreshedIgdb = await db.Games.AsNoTracking().SingleAsync(g => g.Id == igdbGame.Id);
        Assert.That(refreshedIgdb.DurationSyncedAtUtc, Is.Null);
        Assert.That(refreshedIgdb.MainStoryMinutes, Is.Null);
        Assert.That(refreshedIgdb.ExplorerMinutes, Is.Null);
        Assert.That(refreshedIgdb.CompletionistMinutes, Is.Null);
        Assert.That(refreshedIgdb.DurationSource, Is.Null);
        Assert.That(refreshedIgdb.TimeToBeatHastilyMinutes, Is.Null);
        Assert.That(refreshedIgdb.TimeToBeatNormallyMinutes, Is.Null);
        Assert.That(refreshedIgdb.TimeToBeatCompletelyMinutes, Is.Null);

        var refreshedManual = await db.Games.AsNoTracking().SingleAsync(g => g.Id == manualGame.Id);
        Assert.That(refreshedManual.DurationSource, Is.EqualTo("manual"));
        Assert.That(refreshedManual.MainStoryMinutes, Is.EqualTo(1200));
        Assert.That(refreshedManual.ExplorerMinutes, Is.EqualTo(1800));
        Assert.That(refreshedManual.CompletionistMinutes, Is.EqualTo(2400));
        Assert.That(refreshedManual.DurationSyncedAtUtc, Is.Not.Null);
    }

    [Test]
    public async Task LazySyncAndManualDurationsEndpoint_WorkEndToEnd()
    {
        await using var connection = new SqliteConnection("DataSource=:memory:");
        await connection.OpenAsync();

        await using var factory = new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder =>
            {
                builder.UseEnvironment("Testing");
                builder.UseSetting("Jwt:Secret", TestJwtSecret);
                builder.UseSetting("Jwt:Issuer", "spearow-test");
                builder.UseSetting("Jwt:Audience", "spearow-api");

                builder.ConfigureServices(services =>
                {
                    var descriptor = services.SingleOrDefault(
                        d => d.ServiceType == typeof(DbContextOptions<AppDbContext>));
                    if (descriptor is not null) services.Remove(descriptor);

                    services.AddDbContext<AppDbContext>(opt => opt.UseSqlite(connection));
                });
            });

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.DurationCatalogEntries.Add(
                DurationCatalogEntry.Create("Alan Wake 2", "alan wake 2", "Remedy Entertainment", 2023, 1140, 1500, 1980));
            await db.SaveChangesAsync();
        }

        var unauthenticatedClient = factory.CreateClient();
        var unauthPatch = await unauthenticatedClient.PatchAsJsonAsync(
            $"/api/games/{Guid.NewGuid()}/durations",
            new UpdateGameDurations.Request(100, 200, 300));
        Assert.That(unauthPatch.StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));

        var client = CreateAuthenticatedClient(factory, DatabaseSeeder.DefaultPlayerId, "mayra");

        // Lazy sync via AddGameToShelf
        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(185258, "Alan Wake 2", "alan-wake-2", null, 2023, Developer: "Remedy Entertainment"));
        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var added = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();
        Assert.That(added, Is.Not.Null);
        Assert.That(added!.MainStoryMinutes, Is.EqualTo(1140));
        Assert.That(added.ExplorerMinutes, Is.EqualTo(1500));
        Assert.That(added.CompletionistMinutes, Is.EqualTo(1980));
        Assert.That(added.DurationSource, Is.EqualTo("seed"));

        // Verify GetMyShelf returns duration fields
        var shelf = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        var shelfItem = shelf!.Items.Single(s => s.GameId == added.GameId);
        Assert.That(shelfItem.MainStoryMinutes, Is.EqualTo(1140));
        Assert.That(shelfItem.DurationSource, Is.EqualTo("seed"));

        // Verify GetGameDetails returns duration fields
        var details = await client.GetFromJsonAsync<GetGameDetails.Response>($"/api/games/{added.GameId}");
        Assert.That(details, Is.Not.Null);
        Assert.That(details!.DurationSource, Is.EqualTo("seed"));

        // Negative validation returns 400
        var invalidPatch = await client.PatchAsJsonAsync(
            $"/api/games/{added.GameId}/durations",
            new UpdateGameDurations.Request(-10, 1500, 1980));
        Assert.That(invalidPatch.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        // Nonexistent game returns 404
        var missingPatch = await client.PatchAsJsonAsync(
            $"/api/games/{Guid.NewGuid()}/durations",
            new UpdateGameDurations.Request(100, 200, 300));
        Assert.That(missingPatch.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));

        // Valid manual update sets durationSource = "manual"
        var validPatch = await client.PatchAsJsonAsync(
            $"/api/games/{added.GameId}/durations",
            new UpdateGameDurations.Request(1200, 1620, 2100));
        Assert.That(validPatch.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var updated = await validPatch.Content.ReadFromJsonAsync<UpdateGameDurations.Response>();
        Assert.That(updated, Is.Not.Null);
        Assert.That(updated!.MainStoryMinutes, Is.EqualTo(1200));
        Assert.That(updated.ExplorerMinutes, Is.EqualTo(1620));
        Assert.That(updated.CompletionistMinutes, Is.EqualTo(2100));
        Assert.That(updated.DurationSource, Is.EqualTo("manual"));

        // Verify catalog reflects manual update
        var catalog = await client.GetFromJsonAsync<List<Application.DTOs.CatalogGameDto>>("/api/catalog");
        var catalogItem = catalog!.Single(c => c.Id == added.GameId);
        Assert.That(catalogItem.MainStoryMinutes, Is.EqualTo(1200));
        Assert.That(catalogItem.DurationSource, Is.EqualTo("manual"));

        // Verify LogSession also triggers lazy sync even when no duration exists (DurationSyncedAtUtc != null)
        var sessionResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new LogSession.Request(IgdbId: 777888, Title: "Unlisted Test Game", Slug: "unlisted-test-game", DurationMinutes: 60));
        Assert.That(sessionResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        using (var verifyScope = factory.Services.CreateScope())
        {
            var db = verifyScope.ServiceProvider.GetRequiredService<AppDbContext>();
            var unlisted = await db.Games.AsNoTracking().SingleAsync(g => g.IgdbId == 777888);
            Assert.That(unlisted.DurationSyncedAtUtc, Is.Not.Null);
            Assert.That(unlisted.DurationSource, Is.Null);
        }
    }

    [Test]
    public async Task SearchGames_NeverCallsExternalDurationProvider_WhileAddGameToShelfStillEnrichesOnSave()
    {
        await using var connection = new SqliteConnection("DataSource=:memory:");
        await connection.OpenAsync();

        var spyDurationProvider = new SpyDurationProvider();

        await using var factory = new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder =>
            {
                builder.UseEnvironment("Testing");
                builder.UseSetting("Jwt:Secret", TestJwtSecret);
                builder.UseSetting("Jwt:Issuer", "spearow-test");
                builder.UseSetting("Jwt:Audience", "spearow-api");

                builder.ConfigureServices(services =>
                {
                    var dbDescriptor = services.SingleOrDefault(
                        d => d.ServiceType == typeof(DbContextOptions<AppDbContext>));
                    if (dbDescriptor is not null) services.Remove(dbDescriptor);

                    services.AddDbContext<AppDbContext>(opt => opt.UseSqlite(connection));

                    var catalogDescriptor = services.SingleOrDefault(
                        d => d.ServiceType == typeof(IGameCatalogProvider));
                    if (catalogDescriptor is not null) services.Remove(catalogDescriptor);
                    services.AddSingleton<IGameCatalogProvider, FakeSpiderManCatalogProvider>();

                    var durationDescriptor = services.SingleOrDefault(
                        d => d.ServiceType == typeof(IGameDurationProvider));
                    if (durationDescriptor is not null) services.Remove(durationDescriptor);
                    services.AddSingleton<IGameDurationProvider>(spyDurationProvider);
                });
            });

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.DurationCatalogEntries.Add(
                DurationCatalogEntry.Create(
                    "Marvel's Spider-Man",
                    "marvel s spider man",
                    "Insomniac Games",
                    2018,
                    990,
                    1440,
                    1920));
            await db.SaveChangesAsync();
        }

        var unauthClient = factory.CreateClient();
        var searchResp = await unauthClient.GetAsync("/api/games/search?q=Spider-Man");
        Assert.That(searchResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var searchPayload = await searchResp.Content.ReadFromJsonAsync<SearchGames.Response>();
        Assert.That(searchPayload, Is.Not.Null);
        var spiderMan = searchPayload!.Items.Single(g => g.IgdbId == 19560);
        Assert.That(spiderMan.MainStoryMinutes, Is.EqualTo(990));
        Assert.That(spiderMan.DurationSource, Is.EqualTo("seed"));
        Assert.That(spyDurationProvider.ResolveCallCount, Is.EqualTo(0));

        // Adding a game to shelf must still invoke IGameDurationProvider to enrich durations
        var authClient = CreateAuthenticatedClient(factory, DatabaseSeeder.DefaultPlayerId, "mayra");
        var addResp = await authClient.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(19560, "Marvel's Spider-Man", "marvels-spider-man", null, 2018));
        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var added = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();
        Assert.That(added, Is.Not.Null);
        Assert.That(added!.MainStoryMinutes, Is.EqualTo(1000));
        Assert.That(added.DurationSource, Is.EqualTo("igdb"));
        Assert.That(spyDurationProvider.ResolveCallCount, Is.EqualTo(1));
    }

    private static HttpClient CreateAuthenticatedClient(
        WebApplicationFactory<Program> factory,
        Guid userId,
        string username)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(TestJwtSecret));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: "spearow-test",
            audience: "spearow-api",
            claims:
            [
                new Claim(ClaimTypes.NameIdentifier, userId.ToString()),
                new Claim(ClaimTypes.Name, username),
                new Claim("scope", "spearow.api")
            ],
            expires: DateTime.UtcNow.AddMinutes(15),
            signingCredentials: credentials);

        var jwt = new JwtSecurityTokenHandler().WriteToken(token);
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        return client;
    }

    private sealed class SpyDurationProvider : IGameDurationProvider
    {
        public int ResolveCallCount { get; private set; }

        public Task<GameDurationEstimate?> ResolveAsync(
            long igdbId,
            string title,
            int? releaseYear,
            string? developer,
            CancellationToken ct = default)
        {
            ResolveCallCount++;
            return Task.FromResult<GameDurationEstimate?>(
                new GameDurationEstimate(1000, 1500, 2000, "igdb"));
        }
    }

    private sealed class FakeSpiderManCatalogProvider : IGameCatalogProvider
    {
        private static readonly CatalogGameDto SpiderMan = new(
            IgdbId: 19560,
            Title: "Marvel's Spider-Man",
            Slug: "marvels-spider-man",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co1r77.jpg",
            ReleaseYear: 2018,
            Genres: ["Aventura"],
            Platforms: ["PS4"],
            Developer: "Insomniac Games");

        public Task<IReadOnlyList<CatalogGameDto>> SearchAsync(string query, CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<CatalogGameDto>>([SpiderMan]);

        public Task<IReadOnlyList<GenreDiscoverySectionDto>> DiscoverByGenreAsync(CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<GenreDiscoverySectionDto>>(
            [
                new GenreDiscoverySectionDto("aventura", "Aventura", "Ação e narrativa", [SpiderMan])
            ]);

        public Task<IReadOnlyList<CatalogGameDto>> GetByIdsAsync(IEnumerable<int> igdbIds, CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<CatalogGameDto>>([SpiderMan]);
    }

    private sealed class FakeTimeToBeatHandler : HttpMessageHandler
    {
        public int TokenRequests { get; private set; }
        public int TimeToBeatRequests { get; private set; }
        public string? LastTimeToBeatBody { get; private set; }
        public bool SimulateServerError { get; set; }
        public string? CustomTimeToBeatJson { get; set; }

        protected override async Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            var url = request.RequestUri!.ToString();

            if (url.Contains("oauth2/token", StringComparison.OrdinalIgnoreCase))
            {
                TokenRequests++;
                const string tokenJson = """{"access_token":"cached-twitch-token","expires_in":7200,"token_type":"bearer"}""";
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(tokenJson, Encoding.UTF8, "application/json")
                };
            }

            if (url.EndsWith("/game_time_to_beats", StringComparison.OrdinalIgnoreCase))
            {
                TimeToBeatRequests++;
                LastTimeToBeatBody = request.Content is null
                    ? null
                    : await request.Content.ReadAsStringAsync(cancellationToken);

                if (SimulateServerError)
                {
                    return new HttpResponseMessage(HttpStatusCode.InternalServerError);
                }

                var ttbJson = CustomTimeToBeatJson ?? """
                    [
                      { "game_id": 999001, "hastily": 57600, "normally": 68400, "completely": 111600, "count": 42 }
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
