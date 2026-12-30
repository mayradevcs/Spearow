using System.Net;
using System.Net.Http.Json;
using Api.Features.Games;
using Application.Contracts;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Infrastructure.Persistence.Seed;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging.Abstractions;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public sealed class DlcQueueTests
{
    private sealed class FakeCatalog : IGameCatalogProvider
    {
        public List<CatalogGameDlc> Dlcs { get; } = [];

        public Task<IReadOnlyList<CatalogGameDlc>> GetDlcsAsync(IReadOnlyCollection<int> gameIds, CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<CatalogGameDlc>>([.. Dlcs]);

        public Task<CatalogRelations?> GetRelationsAsync(long igdbId, CancellationToken ct) =>
            Task.FromResult<CatalogRelations?>(new CatalogRelations("Jogo", 0, null, null, [.. Dlcs.Select(d => d.Dlc)]));

        public Task<IReadOnlyList<CatalogGameDto>> SearchAsync(string query, CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<CatalogGameDto>>([]);

        public Task<IReadOnlyList<GenreDiscoverySectionDto>> DiscoverByGenreAsync(CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<GenreDiscoverySectionDto>>([]);

        public Task<IReadOnlyList<CatalogGameDto>> GetByIdsAsync(IEnumerable<int> igdbIds, CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<CatalogGameDto>>([]);
    }

    private SqliteConnection _connection = null!;
    private WebApplicationFactory<Program> _factory = null!;
    private HttpClient _owner = null!;
    private FakeCatalog _catalog = null!;

    [SetUp]
    public async Task SetUp()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();
        _catalog = new FakeCatalog();
        _factory = ApiTestHost.CreateFactory(_connection, configureServices: services =>
        {
            services.RemoveAll<IGameCatalogProvider>();
            services.AddSingleton<IGameCatalogProvider>(_catalog);
        });
        _owner = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        await WithDbAsync(async db =>
        {
            var player = await db.Users.SingleAsync(u => u.Id == DatabaseSeeder.DefaultPlayerId);
            player.ChangeRole(UserRole.Admin);
            await db.EnableTwoFactorAsync(player.Id);
            await db.SaveChangesAsync();
        });
        _catalog.Dlcs.Add(new CatalogGameDlc(119133, new CatalogRelatedDlc(900001, "Expansão Nova", null, 2026, false)));
    }

    [TearDown]
    public void TearDown()
    {
        _owner.Dispose();
        _factory.Dispose();
        _connection.Dispose();
    }

    private async Task WithDbAsync(Func<AppDbContext, Task> action)
    {
        using var scope = _factory.Services.CreateScope();
        await action(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    private Task SyncAsync() =>
        new DlcDiscovery(_factory.Services.GetRequiredService<IServiceScopeFactory>(), TimeProvider.System, NullLogger<DlcDiscovery>.Instance)
            .SyncAsync(CancellationToken.None);

    private Task<HttpResponseMessage> DecideAsync(bool listed) =>
        _owner.PostAsJsonAsync("/api/staff/catalog/queue", new { igdbIds = new[] { 900001L }, listed });

    private async Task<(int Pending, int Ignored, int Approved)> CountAsync()
    {
        var count = (0, 0, 0);
        await WithDbAsync(async db => count = (
            await db.PendingDlcs.CountAsync(d => d.IgdbId == 900001),
            await db.IgnoredDlcs.CountAsync(d => d.IgdbId == 900001),
            await db.Dlcs.CountAsync(d => d.IgdbId == 900001)));
        return count;
    }

    private async Task ImportIgnoredAsync()
    {
        var file = Path.GetTempFileName();
        await File.WriteAllTextAsync(file, "[900001]");
        using var scope = _factory.Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<DlcCatalogSeedImporter>().ImportIgnoredAsync(file);
        File.Delete(file);
    }

    [Test]
    public async Task NewDlc_EntersTheQueueOnce()
    {
        await SyncAsync();
        await SyncAsync();

        Assert.That(await CountAsync(), Is.EqualTo((1, 0, 0)));
    }

    [Test]
    public async Task Rejected_NeverComesBack()
    {
        await SyncAsync();
        var response = await DecideAsync(false);
        await SyncAsync();

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        Assert.That(await CountAsync(), Is.EqualTo((0, 1, 0)));
    }

    [Test]
    public async Task Approved_LeavesTheQueue_AndIsOnlyUpdatedAfterwards()
    {
        await SyncAsync();
        await DecideAsync(true);
        _catalog.Dlcs[0] = new CatalogGameDlc(119133, new CatalogRelatedDlc(900001, "Nome Novo", null, 2026, false));
        await SyncAsync();

        Assert.That(await CountAsync(), Is.EqualTo((0, 0, 1)));
        await WithDbAsync(async db =>
            Assert.That((await db.Dlcs.SingleAsync(d => d.IgdbId == 900001)).Name, Is.EqualTo("Nome Novo")));
    }

    [Test]
    public async Task Blocklisted_IsSkipped_AndAnApprovedOneIsNotBlockedAgain()
    {
        await ImportIgnoredAsync();
        await SyncAsync();
        Assert.That(await CountAsync(), Is.EqualTo((0, 1, 0)));

        await WithDbAsync(async db =>
        {
            db.IgnoredDlcs.RemoveRange(db.IgnoredDlcs);
            db.Dlcs.Add(Dlc.Create(900001, 119133, "Expansão Nova", DlcKind.Campaign));
            await db.SaveChangesAsync();
        });
        await ImportIgnoredAsync();

        Assert.That(await CountAsync(), Is.EqualTo((0, 0, 1)));
    }

    [Test]
    public async Task Approving_ADlcThatIsAlreadyInTheCatalog_ShowsItAndEmptiesTheQueue()
    {
        await SyncAsync();
        await WithDbAsync(async db =>
        {
            var dlc = Dlc.Create(900001, 119133, "Expansão Nova", DlcKind.Campaign);
            dlc.Hide();
            db.Dlcs.Add(dlc);
            await db.SaveChangesAsync();
        });

        var response = await DecideAsync(true);

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        Assert.That(await CountAsync(), Is.EqualTo((0, 0, 1)));
        await WithDbAsync(async db =>
            Assert.That((await db.Dlcs.SingleAsync(d => d.IgdbId == 900001)).IsHidden, Is.False));
    }

    [Test]
    public async Task ApprovingOnTheSheet_RemovesFromTheBlocklist()
    {
        await ImportIgnoredAsync();

        var response = await _owner.PutAsJsonAsync("/api/staff/catalog/119133/dlcs/900001", new { listed = true });

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That(await CountAsync(), Is.EqualTo((0, 0, 1)));
    }
}
