using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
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
public class UserOnboardingAndProfileIntegrationTests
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
        string email,
        string username)
    {
        var client = _factory.CreateClient();

        var reg = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Jogador Teste", username, email, "SenhaForte!2026"));
        Assert.That(reg.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var confirm = await client.PostAsJsonAsync("/api/auth/confirm-email",
            new ConfirmEmailRequest(_emailSender.LastToken!));
        Assert.That(confirm.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        var loginResp = await client.PostAsJsonAsync("/api/auth/login",
            new LoginRequest(email, "SenhaForte!2026"));
        Assert.That(loginResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var auth = (await loginResp.Content.ReadFromJsonAsync<AuthTokenResponse>())!;
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return (client, auth);
    }

    [Test]
    public async Task Register_SetsCreatedAtUtcInUtc_AndLeavesOnboardingCompletedAtUtcNull()
    {
        var before = DateTimeOffset.UtcNow;
        var (client, _) = await RegisterConfirmAndLoginAsync("novo_onb@spearow.app", "novoonb");
        var after = DateTimeOffset.UtcNow;

        var profile = await client.GetFromJsonAsync<PlayerProfileDto>("/api/profile");
        Assert.That(profile, Is.Not.Null);
        Assert.That(profile!.CreatedAtUtc, Is.GreaterThanOrEqualTo(before.AddSeconds(-2)));
        Assert.That(profile.CreatedAtUtc, Is.LessThanOrEqualTo(after.AddSeconds(2)));
        Assert.That(profile.CreatedAtUtc.Offset, Is.EqualTo(TimeSpan.Zero));
        Assert.That(profile.OnboardingCompletedAtUtc, Is.Null);
        Assert.That(profile.IsProfilePublic, Is.True);
    }

    [Test]
    public async Task CompleteOnboarding_WithOptionalPayload_UpdatesProfileAndIsIdempotent()
    {
        var (client, _) = await RegisterConfirmAndLoginAsync("onb_full@spearow.app", "onbfull");

        Guid favGameId;
        Guid guiltyGameId;
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var game = Game.Create(99101, "Chrono Trigger", "chrono-trigger", null, 1995);
            var guilty = Game.Create(99102, "Sonic 06", "sonic-06", null, 2006);
            db.Games.AddRange(game, guilty);
            await db.SaveChangesAsync();
            favGameId = game.Id;
            guiltyGameId = guilty.Id;
        }

        var firstResp = await client.PostAsJsonAsync("/api/me/onboarding/complete", new
        {
            bio = "Curto JRPGs clássicos",
            favoritePlatform = "Xbox Series",
            ownedPlatforms = new[] { "Xbox Series", "Switch", "PC" },
            favoriteGameId = favGameId,
            favoriteFranchiseSlug = "chrono",
            favoriteFranchiseName = "Chrono",
            guiltyPleasureGameId = guiltyGameId
        });
        Assert.That(firstResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var firstProfile = await firstResp.Content.ReadFromJsonAsync<PlayerProfileDto>();
        Assert.That(firstProfile, Is.Not.Null);
        Assert.That(firstProfile!.OnboardingCompletedAtUtc, Is.Not.Null);
        Assert.That(firstProfile.UpdatedAtUtc, Is.Not.Null);
        Assert.That(firstProfile.Bio, Is.EqualTo("Curto JRPGs clássicos"));
        Assert.That(firstProfile.FavoritePlatform, Is.EqualTo("Xbox Series"));
        Assert.That(firstProfile.OwnedPlatforms, Is.EqualTo(new[] { "Xbox Series", "Switch", "PC" }));
        Assert.That(firstProfile.Favorites?.FavoriteGame?.Id, Is.EqualTo(favGameId));
        Assert.That(firstProfile.Favorites?.FavoriteFranchise?.Slug, Is.EqualTo("chrono"));
        Assert.That(firstProfile.Favorites?.FavoriteFranchise?.Name, Is.EqualTo("Chrono"));
        Assert.That(firstProfile.Favorites?.GuiltyPleasure?.Id, Is.EqualTo(guiltyGameId));

        await Task.Delay(25);

        // Segunda chamada deve ser idempotente no OnboardingCompletedAtUtc (precisão de 0.1ms do DateTimeOffsetToBinaryConverter)
        var secondResp = await client.PostAsJsonAsync("/api/me/onboarding/complete", new { });
        Assert.That(secondResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var secondProfile = await secondResp.Content.ReadFromJsonAsync<PlayerProfileDto>();
        Assert.That(
            secondProfile!.OnboardingCompletedAtUtc,
            Is.EqualTo(firstProfile.OnboardingCompletedAtUtc).Within(TimeSpan.FromMilliseconds(1)));
    }

    [Test]
    public async Task CompleteOnboarding_WithEmptyJsonObject_AndCompletelyEmptyBody_SucceedsIdempotently()
    {
        var (client1, _) = await RegisterConfirmAndLoginAsync("skip_empty@spearow.app", "skipempty");

        // Corpo totalmente vazio (Content = null)
        var emptyReq = new HttpRequestMessage(HttpMethod.Post, "/api/me/onboarding/complete");
        var emptyResp = await client1.SendAsync(emptyReq);
        Assert.That(emptyResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var p1 = await emptyResp.Content.ReadFromJsonAsync<PlayerProfileDto>();
        Assert.That(p1!.OnboardingCompletedAtUtc, Is.Not.Null);

        // Objeto JSON vazio ({})
        var (client2, _) = await RegisterConfirmAndLoginAsync("skip_obj@spearow.app", "skipobj");
        var objResp = await client2.PostAsJsonAsync("/api/me/onboarding/complete", new { });
        Assert.That(objResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var p2 = await objResp.Content.ReadFromJsonAsync<PlayerProfileDto>();
        Assert.That(p2!.OnboardingCompletedAtUtc, Is.Not.Null);
    }

    [Test]
    public async Task CompleteOnboarding_RejectsNonExistentFavoriteOrGuiltyPleasureGameIds()
    {
        var (client, _) = await RegisterConfirmAndLoginAsync("onb_invalid@spearow.app", "onbinvalid");

        var invalidFav = await client.PostAsJsonAsync("/api/me/onboarding/complete", new
        {
            favoriteGameId = Guid.CreateVersion7()
        });
        Assert.That(invalidFav.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var invalidGuilty = await client.PostAsJsonAsync("/api/me/onboarding/complete", new
        {
            guiltyPleasureGameId = Guid.CreateVersion7()
        });
        Assert.That(invalidGuilty.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }

    [Test]
    public async Task CompleteOnboarding_SyncsIgdbFavoriteAndGuiltyPleasureGames_AndReturnsThemInProfile()
    {
        var (client, _) = await RegisterConfirmAndLoginAsync("onb_igdb_fav@spearow.app", "onbigdbfav");

        var completeResp = await client.PostAsJsonAsync("/api/me/onboarding/complete", new
        {
            bio = "Curto RPGs e guilty pleasures.",
            favoritePlatform = "PC",
            ownedPlatforms = new[] { "PC" },
            favoriteGame = new
            {
                igdbId = 99401,
                title = "Chrono Trigger",
                slug = "chrono-trigger",
                coverUrl = "https://images.igdb.com/igdb/image/upload/t_cover_big/ct.jpg",
                releaseYear = 1995,
                genres = new[] { "RPG" },
                officialPlatforms = new[] { "PC" }
            },
            guiltyPleasureGame = new
            {
                igdbId = 99402,
                title = "Sonic 06",
                slug = "sonic-06",
                releaseYear = 2006,
                genres = new[] { "Platform" },
                officialPlatforms = new[] { "Xbox" }
            }
        });

        Assert.That(completeResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var completed = await completeResp.Content.ReadFromJsonAsync<PlayerProfileDto>();
        Assert.That(completed, Is.Not.Null);
        Assert.That(completed!.Favorites?.FavoriteGame?.Title, Is.EqualTo("Chrono Trigger"));
        Assert.That(completed.Favorites?.GuiltyPleasure?.Title, Is.EqualTo("Sonic 06"));

        var fetched = await client.GetFromJsonAsync<PlayerProfileDto>("/api/profile");
        Assert.That(fetched, Is.Not.Null);
        Assert.That(fetched!.Favorites?.FavoriteGame?.Id, Is.EqualTo(completed.Favorites!.FavoriteGame!.Id));
        Assert.That(fetched.Favorites?.GuiltyPleasure?.Id, Is.EqualTo(completed.Favorites!.GuiltyPleasure!.Id));
    }

    [Test]
    public async Task Profile_ReturnsTotalGamesCountAcrossAllStatuses_AndLastSessionAtUtc()
    {
        var (client, auth) = await RegisterConfirmAndLoginAsync("metrics@spearow.app", "metricsuser");

        var session1At = new DateTimeOffset(2026, 12, 10, 18, 0, 0, TimeSpan.Zero);
        var session2At = new DateTimeOffset(2026, 12, 15, 21, 30, 0, TimeSpan.Zero);

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var games = new[]
            {
                Game.Create(99201, "G1", "g1", null, 2020),
                Game.Create(99202, "G2", "g2", null, 2021),
                Game.Create(99203, "G3", "g3", null, 2022),
                Game.Create(99204, "G4", "g4", null, 2023),
                Game.Create(99205, "G5", "g5", null, 2024),
            };
            db.Games.AddRange(games);

            var now = DateTimeOffset.UtcNow;
            db.UserGames.AddRange(
                UserGame.Create(auth.PlayerId, games[0].Id, now, GameStatus.WantToPlay, "PC"),
                UserGame.Create(auth.PlayerId, games[1].Id, now, GameStatus.Playing, "PC"),
                UserGame.Create(auth.PlayerId, games[2].Id, now, GameStatus.Paused, "Switch"),
                UserGame.Create(auth.PlayerId, games[3].Id, now, GameStatus.Completed, "PS5"),
                UserGame.Create(auth.PlayerId, games[4].Id, now, GameStatus.Dropped, "PC"));

            db.GameSessions.AddRange(
                GameSession.Create(auth.PlayerId, games[1].Id, 60, session1At, "Sessão antiga"),
                GameSession.Create(auth.PlayerId, games[3].Id, 90, session2At, "Sessão recente"));
            await db.SaveChangesAsync();
        }

        var profile = await client.GetFromJsonAsync<PlayerProfileDto>("/api/profile");
        Assert.That(profile, Is.Not.Null);
        Assert.That(profile!.TotalGamesCount, Is.EqualTo(5));
        Assert.That(profile.LastSessionAtUtc, Is.EqualTo(session2At));
    }

    [Test]
    public async Task PublicProfile_DoesNotLeakPrivateFields_AndReturns404ForPrivateOrNonExistentUsers()
    {
        var (authClient, auth) = await RegisterConfirmAndLoginAsync("pub_priv@spearow.app", "pubpriv");

        var sessionAt = new DateTimeOffset(2026, 12, 19, 14, 0, 0, TimeSpan.Zero);
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var g = Game.Create(99301, "Public Game", "public-game", null, 2021);
            db.Games.Add(g);
            db.UserGames.Add(UserGame.Create(auth.PlayerId, g.Id, sessionAt, GameStatus.Playing, "PC"));
            db.GameSessions.Add(GameSession.Create(auth.PlayerId, g.Id, 45, sessionAt, "Nota"));
            await db.SaveChangesAsync();
        }

        // Acesso anônimo ao perfil público
        var anonClient = _factory.CreateClient();
        var publicResp = await anonClient.GetAsync("/api/profiles/pubpriv");
        Assert.That(publicResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var rawJson = await publicResp.Content.ReadAsStringAsync();
        using (var doc = JsonDocument.Parse(rawJson))
        {
            var root = doc.RootElement;
            Assert.That(root.TryGetProperty("email", out _), Is.False);
            Assert.That(root.TryGetProperty("emailConfirmed", out _), Is.False);
            Assert.That(root.TryGetProperty("passwordHash", out _), Is.False);
            Assert.That(root.TryGetProperty("lastLoginAtUtc", out _), Is.False);
            Assert.That(root.TryGetProperty("onboardingCompletedAtUtc", out _), Is.False);
            Assert.That(root.TryGetProperty("updatedAtUtc", out _), Is.False);
            Assert.That(root.TryGetProperty("isProfilePublic", out _), Is.False);

            Assert.That(root.GetProperty("username").GetString(), Is.EqualTo("pubpriv"));
            Assert.That(root.GetProperty("totalGamesCount").GetInt32(), Is.EqualTo(1));
        }

        // Tornando perfil privado -> 404 idêntico a usuário inexistente
        var makePrivate = await authClient.PutAsJsonAsync("/api/profile", new UpdateProfileRequest(
            DisplayName: "Jogador Teste",
            Bio: null,
            FavoritePlatform: "PC",
            IsProfilePublic: false));
        Assert.That(makePrivate.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var privateResp = await anonClient.GetAsync("/api/profiles/pubpriv");
        var missingResp = await anonClient.GetAsync("/api/profiles/usuario_que_nao_existe");
        Assert.That(privateResp.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
        Assert.That(missingResp.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    private sealed class CapturingEmailSender : IEmailSender
    {
        public string? LastToken { get; private set; }

        public Task SendEmailConfirmationAsync(string toEmail, string rawToken, CancellationToken ct = default)
        {
            LastToken = rawToken;
            return Task.CompletedTask;
        }
    }
}
