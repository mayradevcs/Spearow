using System.Net;
using System.Net.Http.Json;
using Api.Features.Community;
using Api.Features.Staff;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public class HighlightNoticesAndReportsIntegrationTests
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

    private async Task<HttpClient> UserAsync(string username, UserRole role = UserRole.Player)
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

    private async Task<T> DbAsync<T>(Func<AppDbContext, Task<T>> read)
    {
        using var scope = _factory.Services.CreateScope();
        return await read(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    private static async Task<List<NotificationItemDto>> Bell(HttpClient client) =>
        (await client.GetFromJsonAsync<NotificationsResponseDto>("/api/notifications"))!.Items.ToList();

    private static Task<HttpResponseMessage> Report(
        HttpClient client, string target, string details, string topic = "Name") =>
        client.PostAsJsonAsync($"/api/profile/{target}/report", new ReportRequest(topic, details));

    [Test]
    public async Task OnlyOwnerChangesTheHighlight_AndTheHomeShowsIt()
    {
        var admin = await UserAsync("chefe.um", UserRole.Admin);
        var owner = await OwnerAsync();

        var before = await admin.GetFromJsonAsync<GetCommunityHighlights.Response>("/api/community/highlights");
        Assert.That((before!.Game.Title, before.Game.ArtUrl), Is.EqualTo(("Grand Theft Auto VI", (string?)null)));

        var request = new PublishHighlightRequest(EldenRing, Png);
        Assert.That((await admin.PutAsJsonAsync("/api/staff/highlight", request)).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
        var published = await owner.PutAsJsonAsync("/api/staff/highlight", request);
        Assert.That(published.StatusCode, Is.EqualTo(HttpStatusCode.NoContent), await published.Content.ReadAsStringAsync());

        var after = await admin.GetFromJsonAsync<GetCommunityHighlights.Response>("/api/community/highlights");
        Assert.That(after!.Game.IgdbId, Is.EqualTo(EldenRing));
        Assert.That(after.Game.ArtUrl, Does.StartWith("/api/media/banners/"));
    }

    [Test]
    public async Task Bell_TellsTheRightPeople()
    {
        var player = await UserAsync("jogador.um");
        var moderator = await UserAsync("mod.um", UserRole.Moderator);
        var contributor = await UserAsync("ajuda.um", UserRole.Contributor);
        var admin = await UserAsync("chefe.um", UserRole.Admin);
        var owner = await OwnerAsync();

        await moderator.PostAsJsonAsync("/api/staff/people/jogador.um/sanctions", new ApplySanctionRequest("Warning", "seja gentil", null));
        await moderator.PostAsJsonAsync("/api/staff/people/jogador.um/notes", new AddStaffNoteRequest("de olho"));

        var warning = (await Bell(player)).Single();
        Assert.Multiple(() =>
        {
            Assert.That(warning.Type, Is.EqualTo("Warning"));
            Assert.That(warning.Message, Does.Contain("seja gentil"));
            Assert.That(warning.ActorUsername, Is.Empty);
        });
        Assert.That((await Bell(owner)).Select(n => n.Type), Is.EquivalentTo(new[] { "StaffNoteAdded" }));
        Assert.That(await Bell(moderator), Is.Empty);

        await contributor.PostAsJsonAsync("/api/games/corrections", new GameCorrectionRequest(EldenRing, MainStoryHours: 50));
        await contributor.PostAsJsonAsync("/api/games/corrections", new GameCorrectionRequest(EldenRing, ExplorerHours: 90));
        var waiting = (await Bell(admin)).Single(n => n.Type == "SuggestionsWaiting");
        Assert.That(waiting.Message, Is.EqualTo("2 sugestões esperando aprovação."));

        var queue = (await admin.GetFromJsonAsync<List<SuggestionDto>>("/api/staff/suggestions"))!;
        await admin.PostAsJsonAsync("/api/staff/suggestions/decide", new DecideSuggestionsRequest(
            queue.Select(s => new ApprovedSuggestion(s.Id, s.CurrentValue)).ToList(), []));

        Assert.That((await Bell(admin)).Any(n => n.Type == "SuggestionsWaiting"), Is.False);
        Assert.That((await Bell(owner)).Any(n => n.Type == "SuggestionsWaiting"), Is.False);
        Assert.That((await Bell(contributor)).Single().Type, Is.EqualTo("SuggestionApproved"));
    }

    [Test]
    public async Task Report_BecomesOneNoteAndTellsTheOwner()
    {
        var reporter = await UserAsync("jogador.um");
        await UserAsync("jogador.dois");
        var owner = await OwnerAsync();

        Assert.That((await Report(reporter, "jogador.um", "eu")).StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
        Assert.That((await Report(reporter, "spearow", "o dono")).StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
        var ownerProfile = await reporter.GetFromJsonAsync<PublicProfileDto>("/api/profiles/spearow");
        Assert.That(ownerProfile!.CanBeReported, Is.False);
        Assert.That((await Report(reporter, "jogador.dois", "nome ofensivo")).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        Assert.That((await Report(reporter, "jogador.dois", "de novo")).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        var notes = await DbAsync(db => db.StaffNotes.Select(n => n.Text).ToListAsync());
        Assert.That(notes, Is.EqualTo(new[] { "Denúncia de @jogador.um (Nome ofensivo): nome ofensivo" }));
        Assert.That((await Bell(owner)).Single().Type, Is.EqualTo("Report"));
    }

    [Test]
    public async Task FiveReporters_SilenceForEightHours_UntilStaffDecides()
    {
        await UserAsync("alvo.um");
        await UserAsync("mod.alvo", UserRole.Moderator);
        var admin = await UserAsync("chefe.um", UserRole.Admin);
        var reporters = new List<HttpClient>();
        for (var i = 1; i <= 6; i++)
        {
            reporters.Add(await UserAsync($"denuncia.{i}"));
        }

        Task<List<Sanction>> Silences() => DbAsync(db => db.Sanctions.Where(s => s.Username == "alvo.um").ToListAsync());

        foreach (var reporter in reporters.Take(4))
        {
            await Report(reporter, "alvo.um", "ofensivo");
            await Report(reporter, "mod.alvo", "ofensivo");
        }

        Assert.That(await Silences(), Is.Empty);
        await Report(reporters[4], "alvo.um", "ofensivo");
        await Report(reporters[4], "mod.alvo", "ofensivo");

        var silence = (await Silences()).Single();
        Assert.Multiple(() =>
        {
            Assert.That(silence.IsAutomatic, Is.True);
            Assert.That(silence.EndsAtUtc - silence.CreatedAtUtc, Is.EqualTo(TimeSpan.FromHours(8)));
        });
        Assert.That(await DbAsync(db => db.Sanctions.CountAsync()), Is.EqualTo(1), "moderador não é silenciado sozinho");
        Assert.That((await Bell(admin)).Any(n => n.Type == "SanctionByStaff"), Is.True);

        // Quem a equipe liberou não é silenciado de novo pelas mesmas denúncias.
        Assert.That((await admin.DeleteAsync("/api/staff/people/alvo.um/sanction")).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        await Report(reporters[5], "alvo.um", "ofensivo");
        Assert.That(await Silences(), Has.Count.EqualTo(1));
    }

    [Test]
    public async Task ThreeSeriousReports_SilenceForADay_EvenOverTheShorterOne()
    {
        await UserAsync("alvo.um");
        var reporters = new List<HttpClient>();
        for (var i = 1; i <= 8; i++)
        {
            reporters.Add(await UserAsync($"denuncia.{i}"));
        }

        Assert.That((await Report(reporters[0], "alvo.um", "", "Other")).StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        Assert.That((await Report(reporters[0], "alvo.um", "x", "Qualquer")).StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        foreach (var reporter in reporters.Take(5))
        {
            await Report(reporter, "alvo.um", "", "Bio");
        }

        await Report(reporters[5], "alvo.um", "", "Hate");
        await Report(reporters[6], "alvo.um", "", "Photo");
        Assert.That(await DbAsync(db => db.Sanctions.CountAsync()), Is.EqualTo(1));
        await Report(reporters[7], "alvo.um", "", "Hate");

        var silences = await DbAsync(db => db.Sanctions.ToListAsync());
        var active = silences.Single(s => s.LiftedAtUtc == null);
        Assert.Multiple(() =>
        {
            Assert.That(silences, Has.Count.EqualTo(2));
            Assert.That(active.EndsAtUtc - active.CreatedAtUtc, Is.EqualTo(TimeSpan.FromHours(24)));
        });
    }

    [Test]
    public async Task StaffCanReplaceTheAutomaticSilence()
    {
        var admin = await UserAsync("chefe.um", UserRole.Admin);
        await UserAsync("alvo.um");
        for (var i = 1; i <= 5; i++)
        {
            await Report(await UserAsync($"denuncia.{i}"), "alvo.um", "ofensivo");
        }

        var longer = await admin.PostAsJsonAsync(
            "/api/staff/people/alvo.um/sanctions", new ApplySanctionRequest("Silence", "confirmado", 7));
        Assert.That(longer.StatusCode, Is.EqualTo(HttpStatusCode.NoContent), await longer.Content.ReadAsStringAsync());
    }

    [Test]
    public async Task Repetition_BecomesSystemNoteOncePerDay()
    {
        await UserAsync("jogador.um");
        var userId = await DbAsync(db => db.Users.Where(u => u.Username == "jogador.um").Select(u => u.Id).SingleAsync());

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var now = DateTimeOffset.UtcNow;
            for (var i = 0; i < 17; i++)
            {
                await AbuseWatch.FriendRequestSentAsync(db, userId, now, default);
            }

            db.SignupBlocks.Add(SignupBlock.Create(Guid.CreateVersion7(), SignupBlockKind.Ip, "ip", now.AddDays(-1)));
            await db.SaveChangesAsync();
            for (var i = 0; i < 3; i++)
            {
                await AbuseWatch.SignupAsync(db, userId, "ip", now, default);
            }
        }

        var notes = await DbAsync(db => db.StaffNotes.Select(n => n.Text).ToListAsync());
        Assert.That(notes, Has.Count.EqualTo(3));
    }
}
