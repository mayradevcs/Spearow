using System.Net;
using System.Net.Http.Json;
using Api.Features.Sessions;
using Domain.Entities;
using Infrastructure.Data;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Application.Contracts;
using Infrastructure.ExternalApis;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public class CatalogIntegrityIntegrationTests
{
    private SqliteConnection _connection = null!;
    private WebApplicationFactory<Program> _factory = null!;
    private HttpClient _client = null!;

    [SetUp]
    public void SetUp()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();
        _factory = ApiTestHost.CreateFactory(
            _connection,
            configureServices: services => services.AddSingleton<IGameCatalogProvider, StubGameCatalogProvider>());
        _client = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
    }

    [TearDown]
    public void TearDown()
    {
        _client.Dispose();
        _factory.Dispose();
        _connection.Dispose();
    }

    [Test]
    public async Task UnknownIgdbId_IsRejected_AndNothingEntersTheSharedCatalog()
    {
        var shelf = await _client.PostAsJsonAsync("/api/shelf",
            new ShelfPost(99999999, "Jogo Falso", "jogo-falso", "https://tracker.invalid/x.png", 2001));
        var session = await _client.PostAsJsonAsync("/api/sessions",
            new SessionPost(IgdbId: 99999998, Title: "Outro Falso", Slug: "outro-falso", DurationMinutes: 60));

        Assert.That(shelf.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        Assert.That(session.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        Assert.That(await db.Games.AnyAsync(g => g.IgdbId >= 99999998), Is.False);
    }

    [Test]
    public async Task ClientDate_IsIgnored_AndTheSaveUsesTheServerClock()
    {
        var before = DateTimeOffset.UtcNow;

        var response = await _client.PostAsJsonAsync("/api/sessions", new SessionPost(
            IgdbId: 119133, Title: "Elden Ring", Slug: "elden-ring",
            DurationMinutes: 60, PlayedAt: before.AddDays(-10), CheckpointNote: "nota"));

        var created = await response.Content.ReadFromJsonAsync<LogSession.Response>();
        Assert.That(created!.PlayedAt, Is.InRange(before, DateTimeOffset.UtcNow));
    }

    [Test]
    public async Task Save_CanBeEditedOnlyInsideTheWindow()
    {
        var response = await _client.PostAsJsonAsync("/api/sessions", new SessionPost(
            IgdbId: 119133, Title: "Elden Ring", Slug: "elden-ring", DurationMinutes: 60));
        var created = await response.Content.ReadFromJsonAsync<LogSession.Response>();

        var fresh = await _client.PutAsJsonAsync($"/api/sessions/{created!.SessionId}",
            new { durationMinutes = 90, checkpointNote = "corrigida" });

        Guid oldId;
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var saved = await db.GameSessions.SingleAsync(s => s.Id == created.SessionId);
            var old = GameSession.Create(saved.UserId, saved.GameId, 60, DateTimeOffset.UtcNow - GameSession.EditWindow);
            db.GameSessions.Add(old);
            await db.SaveChangesAsync();
            oldId = old.Id;
        }

        var late = await _client.PutAsJsonAsync($"/api/sessions/{oldId}",
            new { durationMinutes = 90, checkpointNote = "reescrita" });

        var timeline = await _client.GetFromJsonAsync<GetGameSessions.Response>($"/api/shelf/{created.GameId}/sessions");

        Assert.That(timeline!.Sessions.Single(s => s.Id == created.SessionId).CanEdit, Is.True);
        Assert.That(timeline.Sessions.Single(s => s.Id == oldId).CanEdit, Is.False);
        Assert.That(fresh.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That(late.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }

    [TestCase("../x<b>")]
    [TestCase("..")]
    [TestCase("ab")]
    public void UserCreate_RejectsInvalidUsername(string username) =>
        Assert.Throws<Domain.Exceptions.DomainException>(
            () => User.Create("Nome", username, "a@spearow.app", DateTimeOffset.UtcNow));
}
