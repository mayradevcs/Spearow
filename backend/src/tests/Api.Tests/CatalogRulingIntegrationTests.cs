using System.Net;
using System.Net.Http.Json;
using Api.Features.Staff;
using Application.Contracts;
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
public class CatalogRulingIntegrationTests
{
    private const int Remake = 900010;
    private const int Original = 900009;
    private const int Expansion = 900011;

    private sealed class RelationsStub : IGameCatalogProvider
    {
        public Task<CatalogRelations?> GetRelationsAsync(long igdbId, CancellationToken ct) =>
            Task.FromResult<CatalogRelations?>(new CatalogRelations(
                "Jogo Refeito", 8, Original, "Jogo",
                [new CatalogRelatedDlc(Expansion, "Capítulo Extra", null, 2024, false)]));

        public Task<IReadOnlyList<CatalogGameDto>> SearchAsync(string query, CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<CatalogGameDto>>([]);

        public Task<IReadOnlyList<GenreDiscoverySectionDto>> DiscoverByGenreAsync(CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<GenreDiscoverySectionDto>>([]);

        public Task<IReadOnlyList<CatalogGameDto>> GetByIdsAsync(IEnumerable<int> igdbIds, CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<CatalogGameDto>>([]);
    }

    private SqliteConnection _connection = null!;
    private WebApplicationFactory<Program> _factory = null!;

    [SetUp]
    public void SetUp()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();
        _factory = ApiTestHost.CreateFactory(
            _connection,
            configureServices: services => services.AddSingleton<IGameCatalogProvider, RelationsStub>());
    }

    [TearDown]
    public void TearDown()
    {
        _factory.Dispose();
        _connection.Dispose();
    }

    private async Task<HttpClient> UserAsync(string username, UserRole role)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var user = User.Create("Jogador Teste", username, $"{username}@spearow.app", DateTimeOffset.UtcNow);
        user.ConfirmEmail();
        user.SetPasswordHash("hash");
        if (role != UserRole.Player) user.ChangeRole(role);
        db.Users.Add(user);
        await db.SaveChangesAsync();
        if (role >= UserRole.Moderator) await db.EnableTwoFactorAsync(user.Id);
        return _factory.CreateAuthenticatedClient(user.Id, username);
    }

    private static Task<CatalogRulings.Sheet?> SheetAsync(HttpClient client) =>
        client.GetFromJsonAsync<CatalogRulings.Sheet>($"/api/staff/catalog/{Remake}");

    [Test]
    public async Task OnlyAdmins_ModerateTheCatalog()
    {
        var moderator = await UserAsync("modera.um", UserRole.Moderator);

        var response = await moderator.GetAsync($"/api/staff/catalog/{Remake}");

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
    }

    [Test]
    public async Task Admin_ApprovesAndHidesADlc_ThatWasOutOfTheList()
    {
        var admin = await UserAsync("chefe.um", UserRole.Admin);
        var path = $"/api/staff/catalog/{Remake}/dlcs/{Expansion}";

        var before = await SheetAsync(admin);
        await admin.PutAsJsonAsync(path, new CatalogRulings.DlcRequest(true));
        var approved = await SheetAsync(admin);
        await admin.PutAsJsonAsync(path, new CatalogRulings.DlcRequest(false));
        var hidden = await SheetAsync(admin);

        Assert.That(before!.Dlcs.Single().Listed, Is.False);
        Assert.That(approved!.Dlcs.Single().Listed, Is.True);
        Assert.That(hidden!.Dlcs.Single().Listed, Is.False);
    }

    [Test]
    public async Task HiddenGame_CannotBeAdded_AndComesBackInTheList()
    {
        var admin = await UserAsync("chefe.um", UserRole.Admin);

        await admin.PutAsJsonAsync($"/api/staff/catalog/{Remake}", new CatalogRulings.GameRequest(true, false));
        var add = await admin.PostAsJsonAsync("/api/shelf", new { igdbId = Remake, title = "Jogo Refeito", platform = "PC" });
        var list = await admin.GetFromJsonAsync<CatalogRulings.RuledList>("/api/staff/catalog");

        Assert.That(add.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        Assert.That(list!.Games.Select(g => g.IgdbId), Is.EqualTo(new long[] { Remake }));
    }

    [Test]
    public async Task VisualOnlyRemake_GivesHalfTheXp_AfterTheOriginal()
    {
        var admin = await UserAsync("chefe.um", UserRole.Admin);
        Guid userId = default, originalId = default, remakeId = default;
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            userId = (await db.Users.SingleAsync(u => u.Username == "chefe.um")).Id;
            var original = Game.Create(Original, "Jogo", "jogo", null, 2000, [], ["PC"]);
            var remake = Game.Create(Remake, "Jogo Refeito", "jogo-refeito", null, 2022, [], ["PC"]);
            db.Games.AddRange(original, remake);
            var now = DateTimeOffset.UtcNow;
            db.UserGames.AddRange(
                UserGame.Create(userId, original.Id, now, GameStatus.Playing, "PC"),
                UserGame.Create(userId, remake.Id, now, GameStatus.Playing, "PC"));
            await db.SaveChangesAsync();
            (originalId, remakeId) = (original.Id, remake.Id);
        }

        var marked = await admin.PutAsJsonAsync($"/api/staff/catalog/{Remake}", new CatalogRulings.GameRequest(false, true));
        foreach (var gameId in new[] { originalId, remakeId })
        {
            (await admin.PatchAsJsonAsync($"/api/shelf/{gameId}/status",
                new { status = (int)GameStatus.Completed, completionYear = 2026, platform = "PC" }))
                .EnsureSuccessStatusCode();
        }

        using var check = _factory.Services.CreateScope();
        var xp = await check.ServiceProvider.GetRequiredService<AppDbContext>().UserGames.AsNoTracking()
            .Where(ug => ug.UserId == userId)
            .SelectMany(ug => ug.Runs, (ug, run) => new { ug.GameId, run.XpAwarded })
            .ToListAsync();

        Assert.That(marked.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That(
            xp.Single(x => x.GameId == remakeId).XpAwarded,
            Is.EqualTo(xp.Single(x => x.GameId == originalId).XpAwarded / 2));
    }

    [Test]
    public async Task TheLastOfUsPartI_StartsMarkedAsTheSameGame()
    {
        using var scope = _factory.Services.CreateScope();
        var ruling = await scope.ServiceProvider.GetRequiredService<AppDbContext>().GameRulings
            .AsNoTracking().SingleAsync(r => r.IgdbId == 204350);

        Assert.That((ruling.SameAsIgdbId, ruling.IsHidden), Is.EqualTo(((long?)1009, false)));
    }
}
