using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Api.Features.Friends;
using Api.Features.Games;
using Api.Features.Sessions;
using Api.Features.Shelf;
using Application.Contracts;
using Domain.Entities;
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
public class FriendsFeedAndShelfIntegrationTests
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
    public async Task Feed_ReturnsOnlyAcceptedFriendsActivities_NewestFirst()
    {
        // O seed já torna mayra e lucas amigos.
        var lucas = CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
        var mayra = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        await AddGameAsync(lucas, 7001, "Quero Este", GameStatus.WantToPlay);
        await AddGameAsync(lucas, 7002, "Zerei Este", GameStatus.Completed);
        var playing = await AddGameAsync(lucas, 7003, "Jogando Este", GameStatus.Playing);
        await LogSessionAsync(lucas, playing.GameId, 30, "Cheguei na torre");

        var feed = await mayra.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed");

        var items = feed!.Items;
        Assert.That(items.Select(i => i.UserId).Distinct(), Is.EqualTo(new[] { DatabaseSeeder.SecondaryPlayerId }));
        Assert.That(items.Select(i => i.OccurredAtUtc), Is.Ordered.Descending);
        Assert.That(
            items.Take(3).Select(i => (i.GameTitle, i.Action)),
            Is.EquivalentTo(new[]
            {
                ("Jogando Este", GetFriendsFeed.LoggedSession),
                ("Zerei Este", GetFriendsFeed.CompletedGame),
                ("Quero Este", GetFriendsFeed.AddedToWantToPlay)
            }));
        Assert.That(items[0].Username, Is.EqualTo("lucas"));
    }

    [Test]
    public async Task Feed_RequiresAuthentication_AndIsEmptyWithoutFriends()
    {
        var anonymous = await _factory.CreateClient().GetAsync("/api/friends/feed");
        Assert.That(anonymous.StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));

        var stranger = CreateAuthenticatedClient(Guid.CreateVersion7(), "ninguem");
        var feed = await stranger.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed");
        Assert.That(feed!.Items, Is.Empty);
    }

    [Test]
    public async Task FriendShelf_ReturnsSlimItemForPlayingAndPaused()
    {
        var lucas = CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
        var mayra = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var game = await AddGameAsync(lucas, 7003, "Replay Em Andamento", GameStatus.Completed);
        await LogSessionAsync(lucas, game.GameId, 45, "Nota da run 1");
        var replay = await lucas.PostAsJsonAsync(
            $"/api/shelf/{game.Id}/replays",
            new RegisterReplay.Request("PC", GameStatus.Playing));
        Assert.That(replay.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var untouched = await AddGameAsync(lucas, 7004, "Sem Sessao", GameStatus.Paused);

        var json = await mayra.GetFromJsonAsync<JsonElement>("/api/profiles/lucas/shelf");
        var items = json.GetProperty("items").EnumerateArray().ToList();
        JsonElement Item(Guid gameId) => items.Single(i => i.GetProperty("gameId").GetGuid() == gameId);

        var active = Item(game.GameId);
        Assert.That(
            active.EnumerateObject().Select(p => p.Name),
            Is.EquivalentTo(new[]
            {
                "gameId", "userGameId", "title", "coverUrl", "status", "lastCheckpointNote",
                "lastSessionDate", "platform", "runNumber", "isReplay"
            }),
            "A run atual ainda não tem sessões, então totalMinutes é omitido.");
        Assert.That(active.GetProperty("runNumber").GetInt32(), Is.EqualTo(2));
        Assert.That(active.GetProperty("isReplay").GetBoolean(), Is.True);
        Assert.That(active.GetProperty("lastCheckpointNote").GetString(), Is.EqualTo("Nota da run 1"));

        await LogSessionAsync(lucas, game.GameId, 60, "Nota da run 2");
        json = await mayra.GetFromJsonAsync<JsonElement>("/api/profiles/lucas/shelf");
        items = json.GetProperty("items").EnumerateArray().ToList();

        active = Item(game.GameId);
        Assert.That(active.GetProperty("totalMinutes").GetInt32(), Is.EqualTo(60));
        Assert.That(active.GetProperty("lastCheckpointNote").GetString(), Is.EqualTo("Nota da run 2"));
        Assert.That(active.GetProperty("lastSessionDate").ValueKind, Is.EqualTo(JsonValueKind.String));
        Assert.That(Item(untouched.GameId).TryGetProperty("totalMinutes", out _), Is.False);
    }

    [Test]
    public async Task ResyncPlatforms_AddsMissingXbox360_WithoutDroppingExistingPlatforms()
    {
        _ = _factory.CreateClient();
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var game = Game.Create(847, "Resident Evil 5", "re5", null, 2009, officialPlatforms: ["PC", "PS3"]);
        db.Games.Add(game);
        await db.SaveChangesAsync();

        var updated = await ResyncPlatforms.RunAsync(db, new FakeCatalogProvider(), CancellationToken.None);

        Assert.That(updated, Is.EqualTo(1));
        Assert.That(game.OfficialPlatforms, Is.EqualTo(new[] { "PC", "PS3", "Xbox 360" }));
    }

    private static async Task<AddGameToShelf.Response> AddGameAsync(
        HttpClient client,
        int igdbId,
        string title,
        GameStatus status)
    {
        var response = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(
                igdbId, title, $"jogo-{igdbId}", null, 2020,
                Platform: "PS5", Status: status));
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        return (await response.Content.ReadFromJsonAsync<AddGameToShelf.Response>())!;
    }

    private static async Task LogSessionAsync(HttpClient client, Guid gameId, int minutes, string note)
    {
        var response = await client.PostAsJsonAsync(
            "/api/sessions",
            new LogSession.Request(ShelfEntryId: gameId, DurationMinutes: minutes, CheckpointNote: note));
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Created));
    }

    private HttpClient CreateAuthenticatedClient(Guid userId, string username)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(TestJwtSecret));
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
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));

        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", new JwtSecurityTokenHandler().WriteToken(token));
        return client;
    }

    private sealed class FakeCatalogProvider : IGameCatalogProvider
    {
        public Task<IReadOnlyList<CatalogGameDto>> SearchAsync(string query, CancellationToken ct) =>
            throw new NotSupportedException();

        public Task<IReadOnlyList<GenreDiscoverySectionDto>> DiscoverByGenreAsync(CancellationToken ct) =>
            throw new NotSupportedException();

        public Task<IReadOnlyList<CatalogGameDto>> GetByIdsAsync(IEnumerable<int> igdbIds, CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<CatalogGameDto>>(
                [new CatalogGameDto(847, "Resident Evil 5", "re5", null, 2009, Platforms: ["Xbox 360", "PC"])]);
    }
}
