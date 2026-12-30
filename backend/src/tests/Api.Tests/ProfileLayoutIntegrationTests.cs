using System.Net;
using System.Net.Http.Json;
using Application.Contracts;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public class ProfileLayoutIntegrationTests
{
    private SqliteConnection _connection = null!;
    private WebApplicationFactory<Program> _factory = null!;
    private HttpClient _client = null!;

    [SetUp]
    public void SetUp()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();
        _factory = ApiTestHost.CreateFactory(_connection);
        _client = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
    }

    [TearDown]
    public void TearDown()
    {
        _client.Dispose();
        _factory.Dispose();
        _connection.Dispose();
    }

    private async Task<Guid> GameIdAsync(bool completed)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await db.UserGames
            .Where(ug => ug.UserId == DatabaseSeeder.DefaultPlayerId
                && ug.Runs.Any(r => r.Status == GameStatus.Completed) == completed)
            .Select(ug => ug.GameId)
            .FirstAsync();
    }

    private async Task<ProfileLayoutDto> LayoutAsync() =>
        (await _client.GetFromJsonAsync<ProfileLayoutDto>("/api/profile/layout"))!;

    [Test]
    public async Task Layout_StartsEmpty_AndKeepsWhatWasSaved()
    {
        Assert.That((await LayoutAsync()).HiddenBlocks, Is.Empty);
        var gameId = await GameIdAsync(completed: true);

        var response = await _client.PutAsJsonAsync("/api/profile/layout",
            new ProfileLayoutDto(["quero"], ["suas"], [gameId], gameId, null, 180));

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var saved = await LayoutAsync();
        Assert.Multiple(() =>
        {
            Assert.That(saved.HiddenBlocks, Is.EqualTo(new[] { "quero" }));
            Assert.That(saved.HiddenItems, Is.EqualTo(new[] { "suas" }));
            Assert.That(saved.HighlightGameId, Is.EqualTo(gameId));
            Assert.That(saved.HighlightArtPosition, Is.EqualTo(100));
        });
    }

    [Test]
    public async Task Layout_RejectsUnknownBlock_AndForeignArt()
    {
        var gameId = await GameIdAsync(completed: true);

        var unknown = await _client.PutAsJsonAsync("/api/profile/layout",
            ProfileLayoutDto.Default with { HiddenBlocks = ["inventado"] });
        var foreign = await _client.PutAsJsonAsync("/api/profile/layout",
            ProfileLayoutDto.Default with { HighlightGameId = gameId, HighlightArtUrl = "https://exemplo.com/x.png" });

        Assert.That(unknown.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        Assert.That(foreign.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }

    [Test]
    public async Task Highlight_OnlyAcceptsCompletedGames()
    {
        var gameId = await GameIdAsync(completed: false);

        await _client.PutAsJsonAsync("/api/profile/layout", ProfileLayoutDto.Default with { HighlightGameId = gameId });
        var art = await _client.GetAsync($"/api/profile/layout/art/{gameId}");

        Assert.That((await LayoutAsync()).HighlightGameId, Is.Null);
        Assert.That(art.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }
}
