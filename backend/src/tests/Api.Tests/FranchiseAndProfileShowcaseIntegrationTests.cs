using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Api.Features.Games;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Infrastructure.Email;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public class FranchiseAndProfileShowcaseIntegrationTests
{
    private const string TestJwtSecret = "spearow-super-secret-jwt-signing-key-at-least-32-bytes!";
    private SqliteConnection _connection = null!;
    private WebApplicationFactory<Program> _factory = null!;
    private CapturingEmailSender _emailSender = null!;

    [SetUp]
    public void SetUp()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();
        _emailSender = new CapturingEmailSender();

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
                    services.AddSingleton<IEmailSender>(_emailSender);
                });
            });
    }

    [TearDown]
    public void TearDown()
    {
        _factory.Dispose();
        _connection.Dispose();
    }

    private async Task<(HttpClient Client, AuthTokenResponse Auth)> RegisterConfirmAndLoginAsync(
        string email = "showcase@spearow.app",
        string username = "showcaseteste")
    {
        var client = _factory.CreateClient();

        var register = await client.PostAsJsonAsync("/api/auth/register", new
        {
            displayName = "Jogador Showcase",
            username,
            email,
            password = "Password123!"
        });
        Assert.That(register.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var verifyToken = _emailSender.LastToken;
        var confirm = await client.PostAsJsonAsync("/api/auth/confirm-email", new { token = verifyToken });
        Assert.That(confirm.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        var login = await client.PostAsJsonAsync("/api/auth/login", new { email, password = "Password123!" });
        Assert.That(login.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var auth = await login.Content.ReadFromJsonAsync<AuthTokenResponse>();
        Assert.That(auth, Is.Not.Null);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth!.AccessToken);
        return (client, auth);
    }

    [Test]
    public async Task CatalogFranchises_ReturnsDistinctGroupedFranchisesAndFiltersByQuery()
    {
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await db.Database.MigrateAsync();

            db.Games.AddRange(
                Game.Create(
                    10001,
                    "Life is Strange",
                    "life-is-strange",
                    "https://images.igdb.com/lis1.jpg",
                    2015,
                    ["Aventura"],
                    ["PC"],
                    franchiseSlug: "life-is-strange",
                    franchiseName: "Life is Strange"),
                Game.Create(
                    10002,
                    "Life is Strange: Before the Storm",
                    "life-is-strange-before-the-storm",
                    "https://images.igdb.com/lisbts.jpg",
                    2017,
                    ["Aventura"],
                    ["PC"],
                    franchiseSlug: "life-is-strange",
                    franchiseName: "Life is Strange"),
                Game.Create(
                    10003,
                    "Resident Evil 4",
                    "resident-evil-4",
                    "https://images.igdb.com/re4.jpg",
                    2005,
                    ["Shooter"],
                    ["PS2"],
                    franchiseSlug: "resident-evil",
                    franchiseName: "Resident Evil"));
            await db.SaveChangesAsync();
        }

        var client = _factory.CreateClient();
        var all = await client.GetFromJsonAsync<List<GetCatalogFranchises.FranchiseItemResponse>>(
            "/api/catalog/franchises");
        Assert.That(all, Is.Not.Null);
        Assert.That(all!.Count, Is.EqualTo(2));
        Assert.That(all[0].Slug, Is.EqualTo("life-is-strange"));
        Assert.That(all[0].Count, Is.EqualTo(2));
        Assert.That(all[0].CoverUrl, Is.EqualTo("https://images.igdb.com/lis1.jpg"));

        var filtered = await client.GetFromJsonAsync<List<GetCatalogFranchises.FranchiseItemResponse>>(
            "/api/catalog/franchises?q=resident");
        Assert.That(filtered, Is.Not.Null);
        Assert.That(filtered!.Count, Is.EqualTo(1));
        Assert.That(filtered[0].Slug, Is.EqualTo("resident-evil"));
    }

    [Test]
    public async Task ProfileShowcaseAndTimeline_ValidatesAndReturnsFavoritesOwnedPlatformsAndYears()
    {
        var (client, auth) = await RegisterConfirmAndLoginAsync();

        Guid game1Id;
        Guid game2Id;
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var userEntity = await db.Users.SingleAsync(u => u.NormalizedUsername == "showcaseteste");
            var game1 = Game.Create(
                20001,
                "Chrono Trigger",
                "chrono-trigger",
                "https://images.igdb.com/ct.jpg",
                1995,
                ["RPG"],
                ["Retrô"],
                franchiseSlug: "chrono",
                franchiseName: "Chrono");
            var game2 = Game.Create(
                20002,
                "Sonic 06",
                "sonic-the-hedgehog-2006",
                "https://images.igdb.com/s06.jpg",
                2006,
                ["Plataforma"],
                ["PS3"],
                franchiseSlug: "sonic",
                franchiseName: "Sonic");
            db.Games.AddRange(game1, game2);

            var now = DateTimeOffset.UtcNow;
            db.UserGames.AddRange(
                UserGame.Create(
                    userEntity.Id,
                    game1.Id,
                    now,
                    GameStatus.Completed,
                    "R36S",
                    completionYear: 2018,
                    completionTier: CompletionTier.Platinum),
                UserGame.Create(
                    userEntity.Id,
                    game2.Id,
                    now,
                    GameStatus.Completed,
                    "PS3",
                    completionYear: 2024,
                    completionTier: CompletionTier.MainStory));

            await db.SaveChangesAsync();
            game1Id = game1.Id;
            game2Id = game2.Id;
        }

        // Invalid FavoriteGameId -> 400
        var invalidShowcase = await client.PutAsJsonAsync("/api/profile/showcase", new
        {
            favoriteGameId = Guid.NewGuid(),
            favoriteFranchiseSlug = "chrono",
            favoriteFranchiseName = "Chrono",
            guiltyPleasureGameId = (Guid?)null
        });
        Assert.That(invalidShowcase.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        // Update owned platforms via PUT /api/profile
        var updateProfile = await client.PutAsJsonAsync("/api/profile", new
        {
            displayName = "Jogador Showcase",
            bio = "Retro + Moderno",
            favoritePlatform = "PC",
            ownedPlatforms = new[] { "PC", "PS2", "R36S", "Emulador" }
        });
        Assert.That(updateProfile.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        // Valid showcase update
        var validShowcase = await client.PutAsJsonAsync("/api/profile/showcase", new
        {
            favoriteGameId = game1Id,
            favoriteFranchiseSlug = "chrono",
            favoriteFranchiseName = "Chrono",
            guiltyPleasureGameId = game2Id
        });
        Assert.That(validShowcase.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var profile = await client.GetFromJsonAsync<PlayerProfileDto>("/api/profile");
        Assert.That(profile, Is.Not.Null);
        Assert.That(profile!.OwnedPlatforms, Is.EqualTo(new[] { "PC", "PS2", "R36S", "Emulador" }));
        Assert.That(profile.Favorites?.FavoriteGame?.Title, Is.EqualTo("Chrono Trigger"));
        Assert.That(profile.Favorites?.FavoriteFranchise?.Slug, Is.EqualTo("chrono"));
        Assert.That(profile.Favorites?.GuiltyPleasure?.Title, Is.EqualTo("Sonic 06"));

        Assert.That(profile.TimelineByYear, Is.Not.Null);
        Assert.That(profile.TimelineByYear!.Count, Is.EqualTo(2));
        Assert.That(profile.TimelineByYear[0].Year, Is.EqualTo(2018));
        Assert.That(profile.TimelineByYear[0].DominantPlatform, Is.EqualTo("R36S"));
        Assert.That(profile.TimelineByYear[0].DominantGenre, Is.EqualTo("RPG"));
        Assert.That(profile.TimelineByYear[1].Year, Is.EqualTo(2024));
        Assert.That(profile.TimelineByYear[1].CompletedCount, Is.EqualTo(1));
    }

    private sealed class CapturingEmailSender : IEmailSender
    {
        public string? LastToken { get; private set; }

        public List<(string To, string Text)> Sent { get; } = [];

        public Task SendAsync(string toEmail, string subject, string text, CancellationToken ct = default)
        {
            Sent.Add((toEmail, text));
            return Task.CompletedTask;
        }

        public Task SendEmailConfirmationAsync(string toEmail, string rawToken, CancellationToken ct = default)
        {
            LastToken = rawToken;
            return Task.CompletedTask;
        }
    }
}
