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
public class SuggestionIntegrationTests
{
    private const int EldenRing = 119133;
    private const string Png =
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGPojvkGAANTAd5l+BR8AAAAAElFTkSuQmCC";

    private SqliteConnection _connection = null!;
    private WebApplicationFactory<Program> _base = null!;
    private WebApplicationFactory<Program> _factory = null!;

    [SetUp]
    public void SetUp()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();
        _base = ApiTestHost.CreateFactory(_connection, new CapturingEmailSender());
        _factory = _base.WithWebHostBuilder(b =>
        {
            b.UseSetting("Owner:Email", "dono@spearow.app");
            b.UseSetting("Owner:Password", "senha-longa-do-dono-2026");
        });
    }

    [TearDown]
    public void TearDown()
    {
        _factory.Dispose();
        _base.Dispose();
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

    private async Task<HttpClient> OwnerAsync()
    {
        _factory.CreateClient().Dispose();
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var owner = await db.Users.SingleAsync(u => u.Role == UserRole.Owner);
        await db.EnableTwoFactorAsync(owner.Id);
        return _factory.CreateAuthenticatedClient(owner.Id, owner.Username);
    }

    private async Task<Game> GameAsync()
    {
        using var scope = _factory.Services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Games.AsNoTracking()
            .SingleAsync(g => g.IgdbId == EldenRing);
    }

    private static Task<HttpResponseMessage> Suggest(HttpClient client, GameCorrectionRequest request) =>
        client.PostAsJsonAsync("/api/games/corrections", request);

    private static async Task<List<SuggestionDto>> Queue(HttpClient client) =>
        (await client.GetFromJsonAsync<List<SuggestionDto>>("/api/staff/suggestions"))!;

    private static Task<HttpResponseMessage> Decide(
        HttpClient client, IEnumerable<SuggestionDto> approve, IEnumerable<SuggestionDto>? reject = null) =>
        client.PostAsJsonAsync("/api/staff/suggestions/decide", new DecideSuggestionsRequest(
            [.. approve.Select(s => new ApprovedSuggestion(s.Id, s.CurrentValue))],
            [.. (reject ?? []).Select(s => s.Id)]));

    [Test]
    public async Task ApprovedBanner_ReplacesTheOldOne_AndTheCatalogCannotOverwriteIt()
    {
        var contributor = await UserAsync("ajuda.banner", UserRole.Contributor);
        var admin = await UserAsync("chefe.banner", UserRole.Admin);

        var sent = await Suggest(contributor, new(EldenRing, BannerDataUrl: Png));
        Assert.That(sent.StatusCode, Is.EqualTo(HttpStatusCode.OK), await sent.Content.ReadAsStringAsync());
        Assert.That((await Decide(admin, await Queue(admin))).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        var game = await GameAsync();
        var approved = game.BannerUrl;
        game.UpdateMetadata(null, null, null, null, null, null, null, null, null, bannerUrl: "https://images.igdb.com/outro.jpg");

        Assert.Multiple(() =>
        {
            Assert.That(approved, Does.StartWith("/api/media/banners/"));
            Assert.That(game.BannerLocked, Is.True);
            Assert.That(game.BannerUrl, Is.EqualTo(approved));
        });
    }

    [Test]
    public async Task ContributorSuggests_AnotherAdminApproves()
    {
        var player = await UserAsync("jogador.um", UserRole.Player);
        var contributor = await UserAsync("ajuda.um", UserRole.Contributor);
        var admin = await UserAsync("chefe.um", UserRole.Admin);

        Assert.That((await Suggest(player, new(EldenRing, MainStoryHours: 50))).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
        Assert.That((await contributor.GetAsync("/api/staff/suggestions")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));

        var sent = await Suggest(contributor, new(EldenRing, MainStoryHours: 50, AddPlatforms: ["Switch 2"], CoverDataUrl: Png));
        Assert.That(sent.StatusCode, Is.EqualTo(HttpStatusCode.OK), await sent.Content.ReadAsStringAsync());
        await Suggest(admin, new(EldenRing, AddPlatforms: ["Xbox Series"], RemovePlatforms: ["PS4"]));
        var before = await GameAsync();
        Assert.That(before.OfficialPlatforms, Does.Contain("PS4"));

        var queue = await Queue(admin);
        Assert.That(queue, Has.Count.EqualTo(5));
        var own = queue.Where(s => s.IsMine).ToList();
        var others = queue.Where(s => !s.IsMine).ToList();
        Assert.That((await Decide(admin, own)).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
        Assert.That((await Decide(admin, others)).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        var game = await GameAsync();
        Assert.Multiple(() =>
        {
            Assert.That(game.MainStoryMinutes, Is.EqualTo(3000));
            Assert.That(game.CompletionistMinutes, Is.EqualTo(before.CompletionistMinutes));
            Assert.That(game.OfficialPlatforms, Does.Contain("Switch 2"));
            Assert.That(game.CoverUrl, Does.StartWith("/api/media/covers/"));
        });

        var owner = await OwnerAsync();
        Assert.That((await Decide(owner, await Queue(owner))).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        game = await GameAsync();
        Assert.Multiple(() =>
        {
            Assert.That(game.OfficialPlatforms, Does.Contain("Switch 2").And.Contain("Xbox Series").And.Not.Contain("PS4"));
            Assert.That(game.PlatformsLocked, Is.True);
        });

        var history = await admin.GetFromJsonAsync<List<SuggestionDto>>("/api/staff/suggestions?decided=true");
        Assert.That(history, Has.Count.EqualTo(5));
        Assert.That(history!.All(s => s.Status == "Approved" && s.DecidedByUsername is not null), Is.True);
    }

    [Test]
    public async Task CorrectingOneField_KeepsWhatTheSheetAlreadyShowed()
    {
        var owner = await OwnerAsync();
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await db.Games.Where(g => g.IgdbId == EldenRing).ExecuteUpdateAsync(set => set
                .SetProperty(g => g.MainStoryMinutes, (int?)null)
                .SetProperty(g => g.ExplorerMinutes, (int?)null)
                .SetProperty(g => g.CompletionistMinutes, (int?)null)
                .SetProperty(g => g.DurationSource, (string?)null));
        }

        var sent = await Suggest(owner, new(EldenRing, CompletionistHours: 77, AddPlatforms: ["Switch 2"]));
        Assert.That(sent.StatusCode, Is.EqualTo(HttpStatusCode.OK), await sent.Content.ReadAsStringAsync());

        var game = await GameAsync();
        Assert.Multiple(() =>
        {
            Assert.That(game.MainStoryMinutes, Is.EqualTo(3480));
            Assert.That(game.ExplorerMinutes, Is.EqualTo(5940));
            Assert.That(game.CompletionistMinutes, Is.EqualTo(77 * 60));
            Assert.That(game.OfficialPlatforms, Does.Contain("PS5").And.Contain("PS4").And.Contain("Switch 2"));
        });
    }

    [Test]
    public async Task OwnerAppliesDirectly_AndStaleSuggestionDoesNotOverwrite()
    {
        var contributor = await UserAsync("ajuda.um", UserRole.Contributor);
        var owner = await OwnerAsync();
        await Suggest(contributor, new(EldenRing, MainStoryHours: 50));
        var stale = await Queue(owner);

        var direct = await Suggest(owner, new(EldenRing, MainStoryHours: 60, RemovePlatforms: ["PS4"]));
        Assert.That((await direct.Content.ReadFromJsonAsync<CorrectionResultDto>())!.Applied, Is.True);

        Assert.That((await Decide(owner, stale)).StatusCode, Is.EqualTo(HttpStatusCode.Conflict));
        var game = await GameAsync();
        Assert.That(game.MainStoryMinutes, Is.EqualTo(3600));

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var tracked = await db.Games.SingleAsync(g => g.Id == game.Id);
            tracked.UpdateMetadata(null, null, null, ["PC", "PS4"], null, null, null, null, null);
            Assert.That(tracked.OfficialPlatforms, Does.Not.Contain("PS4"));
        }

        var search = await contributor.GetStringAsync("/api/games/search?q=elden");
        Assert.That(search, Does.Not.Contain("PS4"));

        var nothing = await Suggest(owner, new(EldenRing, MainStoryHours: 60, RemovePlatforms: ["PS4"]));
        Assert.That(nothing.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }
}
