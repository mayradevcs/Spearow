using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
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
public class AccountAndBulkShelfIntegrationTests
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
        string email = "conta@spearow.app",
        string username = "contateste")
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
    public async Task Profile_ReturnsCreatedAtUtcAndLastLoginAtUtc_AfterLogin()
    {
        var (client, _) = await RegisterConfirmAndLoginAsync();

        var profile = await client.GetFromJsonAsync<PlayerProfileDto>("/api/profile");
        Assert.That(profile, Is.Not.Null);
        Assert.That(profile!.CreatedAtUtc, Is.Not.EqualTo(default(DateTimeOffset)));
        Assert.That(profile.LastLoginAtUtc, Is.Not.Null);
    }

    [Test]
    public async Task BulkManageShelf_MovesStatusAndRemovesGamesWithSessions()
    {
        var (client, auth) = await RegisterConfirmAndLoginAsync("bulk@spearow.app", "bulktester");

        Guid game1Id;
        Guid game2Id;
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var g1 = Game.Create(8801, "Game One", "game-one", null, 2020);
            var g2 = Game.Create(8802, "Game Two", "game-two", null, 2021);
            db.Games.AddRange(g1, g2);

            var now = DateTimeOffset.UtcNow;
            db.UserGames.AddRange(
                UserGame.CreateInWantToPlay(auth.PlayerId, g1.Id, now, "PC"),
                UserGame.CreateInWantToPlay(auth.PlayerId, g2.Id, now, "PS5"));
            db.GameSessions.Add(GameSession.Create(auth.PlayerId, g1.Id, 60, now, "Boss 1"));
            await db.SaveChangesAsync();
            game1Id = g1.Id;
            game2Id = g2.Id;
        }

        // Move em massa para Paused
        var moveResp = await client.PostAsJsonAsync("/api/shelf/bulk", new
        {
            gameIds = new[] { game1Id, game2Id },
            action = "move-status",
            status = GameStatus.Paused
        });
        Assert.That(moveResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var statuses = await db.UserGames
                .Where(ug => ug.UserId == auth.PlayerId)
                .Select(ug => ug.Status)
                .ToListAsync();
            Assert.That(statuses, Is.All.EqualTo(GameStatus.Paused));
        }

        // Remove game1 em massa (apaga UserGame + GameSession de game1, mantém game2)
        var removeResp = await client.PostAsJsonAsync("/api/shelf/bulk", new
        {
            gameIds = new[] { game1Id },
            action = "remove"
        });
        Assert.That(removeResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var remainingGames = await db.UserGames
                .Where(ug => ug.UserId == auth.PlayerId)
                .Select(ug => ug.GameId)
                .ToListAsync();
            Assert.That(remainingGames, Is.EqualTo(new[] { game2Id }));

            var remainingSessions = await db.GameSessions
                .Where(s => s.UserId == auth.PlayerId)
                .CountAsync();
            Assert.That(remainingSessions, Is.EqualTo(0));
        }
    }

    [Test]
    public async Task DeleteAccount_DeletesUserAndAllAssociatedData_AndRevokesSession()
    {
        var (client, auth) = await RegisterConfirmAndLoginAsync("apagar@spearow.app", "apagartudo");

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var otherUser = User.Create("Amigo", "amigo_outro", "amigo@spearow.app");
            otherUser.SetPasswordHash("hash");
            var game = Game.Create(8803, "Hollow Knight Test", "hk-test", null, 2017);
            db.Users.Add(otherUser);
            db.Games.Add(game);

            var now = DateTimeOffset.UtcNow;
            db.UserGames.Add(UserGame.CreateInWantToPlay(auth.PlayerId, game.Id, now, "PC"));
            db.GameSessions.Add(GameSession.Create(auth.PlayerId, game.Id, 90, now, "Cidade das Lágrimas"));
            var friendship = Friendship.CreatePending(auth.PlayerId, otherUser.Id, now);
            db.Friendships.Add(friendship);
            db.Notifications.Add(Notification.Create(otherUser.Id, auth.PlayerId, NotificationType.FriendRequestReceived, friendship.Id, now));
            await db.SaveChangesAsync();
        }

        var deleteResp = await client.DeleteAsync("/api/account");
        Assert.That(deleteResp.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            Assert.That(await db.Users.AnyAsync(u => u.Id == auth.PlayerId), Is.False);
            Assert.That(await db.UserGames.AnyAsync(ug => ug.UserId == auth.PlayerId), Is.False);
            Assert.That(await db.GameSessions.AnyAsync(s => s.UserId == auth.PlayerId), Is.False);
            Assert.That(await db.Friendships.AnyAsync(f => f.RequesterId == auth.PlayerId || f.AddresseeId == auth.PlayerId), Is.False);
            Assert.That(await db.Notifications.AnyAsync(n => n.RecipientUserId == auth.PlayerId || n.ActorUserId == auth.PlayerId), Is.False);
            Assert.That(await db.RefreshTokens.AnyAsync(rt => rt.UserId == auth.PlayerId), Is.False);
        }

        var refreshAfterDelete = await client.PostAsync("/api/auth/refresh", null);
        Assert.That(refreshAfterDelete.StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));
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
