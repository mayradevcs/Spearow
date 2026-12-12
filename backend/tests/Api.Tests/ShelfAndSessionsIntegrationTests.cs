using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using Api.Features.Games;
using Api.Features.Sessions;
using Api.Features.Shelf;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public class ShelfAndSessionsIntegrationTests
{
    private const string TestJwtSecret = "spearow-super-secret-jwt-signing-key-at-least-32-bytes!";
    private SqliteConnection _connection = null!;
    private WebApplicationFactory<Program> _factory = null!;

    [SetUp]
    public void SetUp()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();

        _factory = new WebApplicationFactory<Program>()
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

                    services.AddDbContext<AppDbContext>(opt => opt.UseSqlite(_connection));
                });
            });
    }

    [TearDown]
    public void TearDown()
    {
        _factory.Dispose();
        _connection.Dispose();
    }

    [Test]
    public async Task SearchGames_ValidatesMinLength_AndReturnsStubResultsWithoutPersisting()
    {
        var client = _factory.CreateClient();

        var shortQueryResp = await client.GetAsync("/api/games/search?q=a");
        Assert.That(shortQueryResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var searchResp = await client.GetAsync("/api/games/search?q=alan");
        Assert.That(searchResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var payload = await searchResp.Content.ReadFromJsonAsync<SearchGames.Response>();
        Assert.That(payload, Is.Not.Null);
        Assert.That(payload!.Items.Any(g => g.IgdbId == 185258 && g.Title == "Alan Wake 2"), Is.True);

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        Assert.That(await db.Games.AnyAsync(g => g.IgdbId == 185258), Is.False);
    }

    [Test]
    public async Task PostShelf_AddsGameInWantToPlay_AndGetShelfReturnsIt()
    {
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(185258, "Alan Wake 2", "alan-wake-2", null, 2023));

        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var created = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();
        Assert.That(created, Is.Not.Null);
        Assert.That(created!.Status, Is.EqualTo(GameStatus.WantToPlay));
        Assert.That(created.IgdbId, Is.EqualTo(185258));

        var duplicateResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(185258, "Alan Wake 2", "alan-wake-2", null, 2023));
        Assert.That(duplicateResp.StatusCode, Is.EqualTo(HttpStatusCode.Conflict));

        var shelf = await client.GetFromJsonAsync<List<GetMyShelf.Response>>("/api/shelf");
        Assert.That(shelf, Is.Not.Null);
        Assert.That(shelf!.Any(s => s.GameId == created.GameId && s.Status == GameStatus.WantToPlay), Is.True);
    }

    [Test]
    public async Task DiscoverGames_ReturnsPopularSectionsByGenre_WithMetadata()
    {
        var client = _factory.CreateClient();

        var resp = await client.GetAsync("/api/games/discover");
        Assert.That(resp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var payload = await resp.Content.ReadFromJsonAsync<DiscoverGames.Response>();
        Assert.That(payload, Is.Not.Null);
        Assert.That(payload!.Sections.Count, Is.GreaterThanOrEqualTo(3));
        Assert.That(payload.Sections.Any(s => s.Slug == "rpg"), Is.True);

        var firstGame = payload.Sections[0].Games[0];
        Assert.That(firstGame.Genres, Is.Not.Empty);
        Assert.That(firstGame.Platforms, Is.Not.Empty);
        Assert.That(firstGame.TimeToBeatNormallyMinutes, Is.GreaterThan(0));
    }

    [Test]
    public async Task PostShelf_PersistsRichGameMetadataAndSelectedPlatform()
    {
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(
                IgdbId: 185258,
                Title: "Alan Wake 2",
                Slug: "alan-wake-2",
                CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co6jar.jpg",
                ReleaseYear: 2023,
                Genres: ["Aventura", "Shooter"],
                OfficialPlatforms: ["PC", "PlayStation 5", "Xbox Series X|S"],
                TimeToBeatHastilyMinutes: 1140,
                TimeToBeatNormallyMinutes: 1500,
                TimeToBeatCompletelyMinutes: 2100,
                Summary: "Investigação sombria em Bright Falls.",
                Developer: "Remedy Entertainment",
                Platform: "PlayStation 5"));

        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var shelf = await client.GetFromJsonAsync<List<GetMyShelf.Response>>("/api/shelf");
        var item = shelf!.Single(s => s.IgdbId == 185258);
        Assert.That(item.Platform, Is.EqualTo("PlayStation 5"));
        Assert.That(item.Genres, Is.EquivalentTo(new[] { "Aventura", "Shooter" }));
        Assert.That(item.OfficialPlatforms, Is.EquivalentTo(new[] { "PC", "PlayStation 5", "Xbox Series X|S" }));
        Assert.That(item.TimeToBeatNormallyMinutes, Is.EqualTo(1500));
        Assert.That(item.Developer, Is.EqualTo("Remedy Entertainment"));
    }

    [Test]
    public async Task PostSessions_PromotesWantToPlayToPlaying_AndUpdatesLastCheckpointNote()
    {
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(215206, "Silent Hill 2", "silent-hill-2", null, 2024));

        var sessionResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new LogSession.Request(
                IgdbId: 215206,
                Title: "Silent Hill 2",
                Slug: "silent-hill-2",
                CoverUrl: null,
                ReleaseYear: 2024,
                DurationMinutes: 90,
                CheckpointNote: "Cheguei no hospital e peguei a chave"));

        Assert.That(sessionResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var sessionDto = await sessionResp.Content.ReadFromJsonAsync<LogSession.Response>();
        Assert.That(sessionDto, Is.Not.Null);
        Assert.That(sessionDto!.Status, Is.EqualTo(GameStatus.Playing));
        Assert.That(sessionDto.LastCheckpointNote, Is.EqualTo("Cheguei no hospital e peguei a chave"));

        var shelf = await client.GetFromJsonAsync<List<GetMyShelf.Response>>("/api/shelf");
        var item = shelf!.Single(s => s.IgdbId == 215206);
        Assert.That(item.Status, Is.EqualTo(GameStatus.Playing));
        Assert.That(item.LastCheckpointNote, Is.EqualTo("Cheguei no hospital e peguei a chave"));
    }

    [Test]
    public async Task PostSessions_OnCompletedGame_KeepsCompletedStatus()
    {
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(7599, "Life is Strange", "life-is-strange", null, 2015));
        var added = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();

        var patchResp = await client.PatchAsJsonAsync(
            $"/api/shelf/{added!.GameId}/status",
            new UpdateShelfStatus.Request(GameStatus.Completed));
        Assert.That(patchResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var sessionResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new LogSession.Request(
                IgdbId: 7599,
                Title: "Life is Strange",
                Slug: "life-is-strange",
                CoverUrl: null,
                ReleaseYear: 2015,
                DurationMinutes: 60,
                CheckpointNote: "Replay do episódio 1"));

        Assert.That(sessionResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var sessionDto = await sessionResp.Content.ReadFromJsonAsync<LogSession.Response>();
        Assert.That(sessionDto!.Status, Is.EqualTo(GameStatus.Completed));
        Assert.That(sessionDto.LastCheckpointNote, Is.EqualTo("Replay do episódio 1"));
    }

    [Test]
    public async Task PostSessions_RejectsInvalidDuration_OrCheckpointOver140Characters()
    {
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var shortDurationResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new LogSession.Request(
                IgdbId: 204350,
                Title: "The Last of Us Part I",
                Slug: "the-last-of-us-part-i",
                CoverUrl: null,
                ReleaseYear: 2022,
                DurationMinutes: 10,
                CheckpointNote: "Muito curto"));
        Assert.That(shortDurationResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var longNoteResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new LogSession.Request(
                IgdbId: 204350,
                Title: "The Last of Us Part I",
                Slug: "the-last-of-us-part-i",
                CoverUrl: null,
                ReleaseYear: 2022,
                DurationMinutes: 45,
                CheckpointNote: new string('a', 141)));
        Assert.That(longNoteResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }

    private HttpClient CreateAuthenticatedClient(Guid userId, string username)
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", CreateJwt(userId, username));
        return client;
    }

    private static string CreateJwt(Guid userId, string username)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(TestJwtSecret));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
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
            signingCredentials: creds);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
