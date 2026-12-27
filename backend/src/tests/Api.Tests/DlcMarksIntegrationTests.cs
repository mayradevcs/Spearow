using Application.DTOs;
using System.Net;
using System.Net.Http.Json;
using Api.Features.Friends;
using Api.Features.Sessions;
using Api.Features.Shelf;
using Domain.Services;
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
public class DlcMarksIntegrationTests
{
    // Jogos do seed da jogadora padrão: Expedition 33 está Jogando e Elden Ring em Quero Jogar.
    private const long PlayingIgdbId = 250616;
    private const long QueuedIgdbId = 119133;
    private const long PlayingDlc = 900001;
    private const long QueuedDlc = 900002;

    private SqliteConnection _connection = null!;
    private WebApplicationFactory<Program> _factory = null!;
    private HttpClient _client = null!;

    [SetUp]
    public async Task SetUp()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();
        _factory = ApiTestHost.CreateFactory(_connection);
        _client = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        await WithDb(async db =>
        {
            db.Dlcs.AddRange(
                Dlc.Create(PlayingDlc, PlayingIgdbId, "Expansão do jogado", DlcKind.Campaign, releaseYear: 2025),
                Dlc.Create(QueuedDlc, QueuedIgdbId, "Expansão da fila", DlcKind.Campaign, releaseYear: 2024));
            await db.SaveChangesAsync();
        });
    }

    [TearDown]
    public void TearDown()
    {
        _client.Dispose();
        _factory.Dispose();
        _connection.Dispose();
    }

    private async Task WithDb(Func<AppDbContext, Task> action)
    {
        using var scope = _factory.Services.CreateScope();
        await action(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    private async Task<(Guid GameId, Guid RunId)> EntryAsync(long igdbId)
    {
        (Guid, Guid) entry = default;
        await WithDb(async db =>
        {
            var game = await db.Games.SingleAsync(g => g.IgdbId == igdbId);
            var userGame = await db.UserGames.Include(ug => ug.Runs)
                .SingleAsync(ug => ug.GameId == game.Id && ug.UserId == DatabaseSeeder.DefaultPlayerId);
            entry = (game.Id, userGame.GetActiveRun()!.Id);
        });
        return entry;
    }

    private Task<HttpResponseMessage> MarkAsync(Guid runId, long dlc, GameStatus status, int? year = null) =>
        _client.PutAsJsonAsync($"/api/runs/{runId}/dlcs/{dlc}", new DlcMarks.Request(status, year));

    private async Task<IReadOnlyList<DlcMarks.Mark>> MarksAsync() =>
        (await _client.GetFromJsonAsync<DlcMarks.Response>("/api/shelf/dlcs"))!.Items;

    private Task<HttpResponseMessage> PlayDlcAsync(Guid gameId, long dlc) =>
        _client.PostAsJsonAsync("/api/sessions",
            new LogSession.Request(
                ShelfEntryId: gameId, DurationMinutes: 45, CheckpointNote: "na DLC", DlcIgdbId: dlc));

    [Test]
    public async Task QueuedBaseGame_AllowsQueueingTheDlc_ButNotStartingIt()
    {
        var (gameId, runId) = await EntryAsync(QueuedIgdbId);

        var queued = await MarkAsync(runId, QueuedDlc, GameStatus.WantToPlay);
        var started = await MarkAsync(runId, QueuedDlc, GameStatus.Playing);
        var session = await PlayDlcAsync(gameId, QueuedDlc);

        Assert.That(queued.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That(started.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        Assert.That(session.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }

    [Test]
    public async Task DlcSession_StartsTheDlc_AndLeavesTheBaseGameUntouched()
    {
        var (gameId, runId) = await EntryAsync(PlayingIgdbId);
        string? noteBefore = null;
        await WithDb(async db => noteBefore =
            (await db.UserGames.SingleAsync(ug => ug.GameId == gameId && ug.UserId == DatabaseSeeder.DefaultPlayerId))
            .LastCheckpointNote);

        var response = await PlayDlcAsync(gameId, PlayingDlc);

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var mark = (await MarksAsync()).Single();
        Assert.That(mark.RunId, Is.EqualTo(runId));
        Assert.That(mark.Status, Is.EqualTo(GameStatus.Playing));
        Assert.That(mark.TotalMinutes, Is.EqualTo(45));
        Assert.That(mark.LastCheckpointNote, Is.EqualTo("na DLC"));
        await WithDb(async db => Assert.That(
            (await db.UserGames.SingleAsync(ug => ug.GameId == gameId && ug.UserId == DatabaseSeeder.DefaultPlayerId))
            .LastCheckpointNote,
            Is.EqualTo(noteBefore)));
    }

    [Test]
    public async Task SlotNumbersAndProfile_TellBaseGameAndDlcApart()
    {
        var (gameId, _) = await EntryAsync(PlayingIgdbId);
        await PlayDlcAsync(gameId, PlayingDlc);

        var shelf = await _client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        var entry = shelf!.Items.Single(e => e.GameId == gameId);
        var profile = await _client.GetFromJsonAsync<ProfileSessionsResponseDto>("/api/profiles/mayra/sessions");

        // A sessão da DLC é a mais nova: o card do jogo base continua apontando o save anterior.
        Assert.That((await MarksAsync()).Single().LastSlotNumber, Is.EqualTo(entry.SessionCount));
        Assert.That(entry.NoteSlotNumber, Is.EqualTo(entry.SessionCount - 1));
        Assert.That(profile!.Sessions.Select(s => s.DlcName), Does.Contain("Expansão do jogado"));

        var analytics = await _client.GetFromJsonAsync<AnalyticsDto>("/api/analytics");
        Assert.That(analytics!.RecentSessions.Select(s => s.DlcName), Does.Contain("Expansão do jogado"));
    }

    [Test]
    public async Task CompletedDlc_GivesAFixedXp_OnlyWhileCompleted()
    {
        var (_, runId) = await EntryAsync(PlayingIgdbId);
        var before = await XpAsync();

        await MarkAsync(runId, PlayingDlc, GameStatus.Completed, 2026);
        var completed = await XpAsync();
        await MarkAsync(runId, PlayingDlc, GameStatus.Paused);

        Assert.That(completed - before, Is.EqualTo(PlayerProgressionCalculator.CompletedDlcXp));
        Assert.That(await XpAsync(), Is.EqualTo(before));
    }

    [Test]
    public async Task Remaster_OfAnAlreadyCompletedGame_GivesHalfTheXp()
    {
        Guid originalId = default, remasterId = default;
        await WithDb(async db =>
        {
            var original = Game.Create(900001, "Original", "original", null, 2000, [], ["PC"]);
            var remaster = Game.Create(900002, "Original Remastered", "original-remastered", null, 2020, [], ["PC"]);
            remaster.LinkOriginal(900001);
            db.Games.AddRange(original, remaster);
            var now = DateTimeOffset.UtcNow;
            db.UserGames.AddRange(
                UserGame.Create(DatabaseSeeder.DefaultPlayerId, original.Id, now, GameStatus.Playing, "PC"),
                UserGame.Create(DatabaseSeeder.DefaultPlayerId, remaster.Id, now, GameStatus.Playing, "PC"));
            await db.SaveChangesAsync();
            (originalId, remasterId) = (original.Id, remaster.Id);
        });

        var start = await XpAsync();
        await CompleteAsync(originalId);
        var afterOriginal = await XpAsync();
        await CompleteAsync(remasterId);

        Assert.That(await XpAsync() - afterOriginal, Is.EqualTo((afterOriginal - start) / 2));
    }

    private async Task CompleteAsync(Guid gameId)
    {
        var response = await _client.PatchAsJsonAsync(
            $"/api/shelf/{gameId}/status",
            new { status = (int)GameStatus.Completed, completionYear = 2026, platform = "PC" });
        response.EnsureSuccessStatusCode();
    }

    private async Task<int> XpAsync() =>
        (await _client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf"))!.Progression.TotalXp;

    [Test]
    public async Task CompletingTheDlc_KeepsItsOwnYear_AndRemovingTheMarkKeepsTheHours()
    {
        var (gameId, runId) = await EntryAsync(PlayingIgdbId);
        await PlayDlcAsync(gameId, PlayingDlc);

        var tooOld = await MarkAsync(runId, PlayingDlc, GameStatus.Completed, 2001);
        var done = await MarkAsync(runId, PlayingDlc, GameStatus.Completed, 2026);

        Assert.That(tooOld.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        Assert.That(done.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That((await MarksAsync()).Single().CompletedYear, Is.EqualTo(2026));

        var removed = await _client.DeleteAsync($"/api/runs/{runId}/dlcs/{PlayingDlc}");

        Assert.That(removed.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        Assert.That(await MarksAsync(), Is.Empty);
        await WithDb(async db => Assert.That(
            await db.GameSessions.CountAsync(s => s.CampaignRunId == runId && s.DlcId == null && s.DurationMinutes == 45),
            Is.EqualTo(1)));
    }

    [Test]
    public async Task DlcOfAnotherGame_IsRefused_AndDeletingTheRunDeletesItsMarks()
    {
        var (_, runId) = await EntryAsync(PlayingIgdbId);

        var wrongGame = await MarkAsync(runId, QueuedDlc, GameStatus.WantToPlay);
        await MarkAsync(runId, PlayingDlc, GameStatus.Playing);
        var deleted = await _client.DeleteAsync($"/api/runs/{runId}");

        Assert.That(wrongGame.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
        Assert.That(deleted.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        await WithDb(async db => Assert.That(await db.RunDlcs.AnyAsync(), Is.False));
    }

    [Test]
    public async Task FriendFeed_NamesTheDlcThatWasPlayed()
    {
        var (gameId, _) = await EntryAsync(PlayingIgdbId);
        await PlayDlcAsync(gameId, PlayingDlc);
        using var friend = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");

        var feed = await friend.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed");

        Assert.That(feed!.Items.Select(i => i.DlcName), Does.Contain("Expansão do jogado"));
    }
}
