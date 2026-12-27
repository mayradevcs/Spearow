using System.Net;
using System.Net.Http.Json;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public class AccountAndBulkShelfIntegrationTests
{
    private SqliteConnection _connection = null!;
    private WebApplicationFactory<Program> _factory = null!;
    private CapturingEmailSender _emailSender = null!;

    [SetUp]
    public void SetUp()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();
        _emailSender = new CapturingEmailSender();

        _factory = ApiTestHost.CreateFactory(_connection, _emailSender);
    }

    [TearDown]
    public void TearDown()
    {
        _factory.Dispose();
        _connection.Dispose();
    }

    [Test]
    public async Task ShelfStatusBatch_MovesMoreGamesThanTheWriteLimit_InOneRequest()
    {
        var (client, auth) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "lote@spearow.app", "lotetester");

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var now = DateTimeOffset.UtcNow;
            for (var i = 0; i < 40; i++)
            {
                var game = Game.Create(9100 + i, $"Lote {i}", $"lote-{i}", null, 2020);
                db.Games.Add(game);
                db.UserGames.Add(UserGame.Create(auth.PlayerId, game.Id, now, GameStatus.Playing, "PC"));
            }
            await db.SaveChangesAsync();
        }

        List<Guid> gameIds;
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            gameIds = await db.UserGames.Where(ug => ug.UserId == auth.PlayerId).Select(ug => ug.GameId).ToListAsync();
        }

        var response = await client.PostAsJsonAsync("/api/shelf/status", new { gameIds, status = GameStatus.Paused });
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var statuses = await db.UserGames.Where(ug => ug.UserId == auth.PlayerId).Select(ug => ug.Status).ToListAsync();
            Assert.That(statuses, Has.Count.EqualTo(40).And.All.EqualTo(GameStatus.Paused));
        }
    }

    [Test]
    public async Task DeleteAccount_DeletesUserAndAllAssociatedData_AndRevokesSession()
    {
        var (client, auth) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "apagar@spearow.app", "apagartudo");

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var otherUser = User.Create("Amigo", "amigo.outro", "amigo@spearow.app", DateTimeOffset.UtcNow);
            otherUser.SetPasswordHash("hash");
            var game = Game.Create(8803, "Hollow Knight Test", "hk-test", null, 2017);
            db.Users.Add(otherUser);
            db.Games.Add(game);

            var now = DateTimeOffset.UtcNow;
            db.UserGames.Add(UserGame.CreateInWantToPlay(auth.PlayerId, game.Id, now));
            db.GameSessions.Add(GameSession.Create(auth.PlayerId, game.Id, 90, now, "Cidade das Lágrimas"));
            var friendship = Friendship.CreatePending(auth.PlayerId, otherUser.Id, now);
            db.Friendships.Add(friendship);
            db.Notifications.Add(Notification.Create(otherUser.Id, auth.PlayerId, NotificationType.FriendRequestReceived, friendship.Id, now));
            await db.SaveChangesAsync();
        }

        var wrongResp = await client.SendAsync(new HttpRequestMessage(HttpMethod.Delete, "/api/account")
        {
            Content = JsonContent.Create(new DeleteAccountRequest("senha-errada"))
        });
        Assert.That(wrongResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var deleteResp = await client.SendAsync(new HttpRequestMessage(HttpMethod.Delete, "/api/account")
        {
            Content = JsonContent.Create(new DeleteAccountRequest("SenhaForte!2026"))
        });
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
}
