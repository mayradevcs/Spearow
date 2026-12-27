using System.Net;
using System.Net.Http.Json;
using Api.Features.Games;
using Application.Contracts;
using Domain.Entities;
using Infrastructure.Data;
using Infrastructure.ExternalApis;
using Infrastructure.Persistence.Seed;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public class DlcCatalogIntegrationTests
{
    private const int EldenRingIgdbId = 119133;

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

    private async Task AddAsync(params Dlc[] entries)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.Dlcs.AddRange(entries);
        await db.SaveChangesAsync();
    }

    [Test]
    public async Task CampaignDlc_LeavesSearch_AndCannotBeAddedAsAGame()
    {
        await AddAsync(Dlc.Create(EldenRingIgdbId, 1, "Elden Ring", DlcKind.Campaign));

        var search = await _client.GetFromJsonAsync<SearchGames.Response>("/api/games/search?q=Elden");
        var shelf = await _client.PostAsJsonAsync("/api/shelf",
            new ShelfPost(EldenRingIgdbId, "Elden Ring", "elden-ring", "", 2022));

        Assert.That(search!.Items.Select(i => i.IgdbId), Does.Not.Contain(EldenRingIgdbId));
        Assert.That(shelf.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }

    [Test]
    public async Task BaseGame_ListsOnlyVisibleCampaignDlcs_OldestFirst()
    {
        var hidden = Dlc.Create(3, EldenRingIgdbId, "Oculta", DlcKind.Campaign);
        hidden.Hide();
        await AddAsync(
            Dlc.Create(1, EldenRingIgdbId, "Segunda", DlcKind.Campaign, releaseYear: 2024),
            Dlc.Create(2, EldenRingIgdbId, "Primeira", DlcKind.Campaign, releaseYear: 2023),
            hidden,
            Dlc.Create(4, EldenRingIgdbId, "Jogo próprio", DlcKind.Standalone));

        var response = await _client.GetFromJsonAsync<GetGameDlcs.Response>($"/api/games/dlcs/{EldenRingIgdbId}");

        Assert.That(response!.Items.Select(i => i.Name), Is.EqualTo(new[] { "Primeira", "Segunda" }));

        var counts = await _client.GetFromJsonAsync<GetGameDlcs.CountsResponse>("/api/games/dlcs");
        Assert.That(counts!.Items, Is.EqualTo(new[] { new GetGameDlcs.Count(EldenRingIgdbId, 2) }));
    }

    [Test]
    public async Task DlcIncludedInAnotherVersion_ShowsOnBothGames()
    {
        await AddAsync(Dlc.Create(1, EldenRingIgdbId, "Incluída", DlcKind.Campaign, alsoIn: [500]));

        var original = await _client.GetFromJsonAsync<GetGameDlcs.Response>($"/api/games/dlcs/{EldenRingIgdbId}");
        var version = await _client.GetFromJsonAsync<GetGameDlcs.Response>("/api/games/dlcs/500");
        var counts = await _client.GetFromJsonAsync<GetGameDlcs.CountsResponse>("/api/games/dlcs");

        Assert.That(original!.Items.Select(i => i.Name), Is.EqualTo(new[] { "Incluída" }));
        Assert.That(version!.Items.Select(i => i.Name), Is.EqualTo(new[] { "Incluída" }));
        Assert.That(counts!.Items.Select(c => c.IgdbId), Is.EquivalentTo(new long[] { EldenRingIgdbId, 500 }));
    }

    [Test]
    public async Task SeedFile_LoadsCompletely_AndNeverOverwritesModeration()
    {
        var path = Path.Combine(AppContext.BaseDirectory, "Data", "dlc-catalog.json");
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var importer = scope.ServiceProvider.GetRequiredService<DlcCatalogSeedImporter>();

        await importer.ImportAsync(path);
        var total = await db.Dlcs.CountAsync();
        var first = await db.Dlcs.OrderBy(d => d.IgdbId).FirstAsync();
        first.Hide();
        await db.SaveChangesAsync();
        await importer.ImportAsync(path);

        Assert.That(total, Is.EqualTo(943));
        Assert.That(await db.Dlcs.CountAsync(), Is.EqualTo(total));
        // Left Behind também vem no Part I.
        var leftBehind = await db.Dlcs.AsNoTracking().SingleAsync(d => d.IgdbId == 11790);
        Assert.That(leftBehind.AlsoInIgdbIds, Does.Contain(204350L));
        Assert.That(await db.Dlcs.AsNoTracking().AnyAsync(d => d.IgdbId == first.IgdbId && d.IsHidden), Is.True);
    }

    [TestCase(null, 0, true)]
    [TestCase(null, 2, false)]
    [TestCase(null, 4, false)]
    [TestCase(DlcKind.Campaign, 4, false)]
    [TestCase(DlcKind.Standalone, 4, true)]
    public void ShowsAsGame_FollowsTheCuration(DlcKind? kind, int gameType, bool expected)
    {
        var entry = kind is null ? null : Dlc.Create(1, 2, "DLC", kind.Value);

        Assert.That(Dlc.ShowsAsGame(entry, gameType), Is.EqualTo(expected));
    }
}
