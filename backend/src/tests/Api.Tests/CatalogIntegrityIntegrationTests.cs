using System.Net;
using System.Net.Http.Json;
using Api.Features.Sessions;
using Api.Features.Shelf;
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
        // Catálogo que só conhece os jogos do stub: o ID inventado não existe para ele.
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
    public async Task BackdatedSession_KeepsTheLatestCheckpoint_AndFutureDateIsRejected()
    {
        var now = DateTimeOffset.UtcNow;
        SessionPost Session(DateTimeOffset playedAt, string note) => new(
            IgdbId: 119133, Title: "Elden Ring", Slug: "elden-ring",
            DurationMinutes: 60, PlayedAt: playedAt, CheckpointNote: note);

        await _client.PostAsJsonAsync("/api/sessions", Session(now, "nota nova"));
        var backdated = await _client.PostAsJsonAsync("/api/sessions", Session(now.AddDays(-10), "nota velha"));
        var future = await _client.PostAsJsonAsync("/api/sessions", Session(now.AddDays(3), "do futuro"));

        var created = await backdated.Content.ReadFromJsonAsync<LogSession.Response>();
        Assert.That(created!.LastCheckpointNote, Is.EqualTo("nota nova"));
        Assert.That(future.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }

    [TestCase("../x<b>")]
    [TestCase("..")]
    [TestCase("ab")]
    public void UserCreate_RejectsInvalidUsername(string username) =>
        Assert.Throws<Domain.Exceptions.DomainException>(
            () => User.Create("Nome", username, "a@spearow.app", DateTimeOffset.UtcNow));
}
