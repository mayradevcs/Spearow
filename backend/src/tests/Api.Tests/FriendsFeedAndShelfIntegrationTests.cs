using Microsoft.EntityFrameworkCore;
using Api.Features.Profile;
using Infrastructure.Media;
using Application.DTOs;
using Api.Features.Account;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Api.Features.Friends;
using Api.Features.Games;
using Api.Features.Shelf;
using Application.Contracts;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public class FriendsFeedAndShelfIntegrationTests
{
    private SqliteConnection _connection = null!;
    private WebApplicationFactory<Program> _factory = null!;

    [SetUp]
    public void SetUp()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();

        _factory = ApiTestHost.CreateFactory(_connection);
    }

    [TearDown]
    public void TearDown()
    {
        _factory.Dispose();
        _connection.Dispose();
    }

    [Test]
    public async Task Feed_ReturnsOnlyAcceptedFriendsActivities_NewestFirst()
    {
        var lucas = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
        var mayra = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        await AddGameAsync(lucas, 7001, "Quero Este", GameStatus.WantToPlay);
        await AddGameAsync(lucas, 7002, "Zerei Este", GameStatus.Completed);
        var playing = await AddGameAsync(lucas, 7003, "Jogando Este", GameStatus.Playing);
        await LogSessionAsync(lucas, playing.GameId, 30, "Cheguei na torre");

        var feed = await mayra.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed");

        var items = feed!.Items;
        Assert.That(items.Select(i => i.UserId).Distinct(), Is.EqualTo([DatabaseSeeder.SecondaryPlayerId]));
        Assert.That(items.Select(i => i.OccurredAtUtc), Is.Ordered.Descending);
        Assert.That(
            items.Take(4).Select(i => (i.GameTitle, i.Action)),
            Is.EquivalentTo(
            [
                ("Jogando Este", GetFriendsFeed.LoggedSession),
                ("Jogando Este", GetFriendsFeed.StartedGame),
                ("Zerei Este", GetFriendsFeed.CompletedGame),
                ("Quero Este", GetFriendsFeed.AddedToWantToPlay)
            ]));
        Assert.That(items[0].Username, Is.EqualTo("lucas"));
        var session = items.First(i => i.Action == GetFriendsFeed.LoggedSession && i.GameTitle == "Jogando Este");
        Assert.That(
            (session.DurationMinutes, session.CheckpointNote, session.Platform),
            Is.EqualTo((30, "Cheguei na torre", "PS5")));
    }

    [Test]
    public async Task Feed_ShowsReaction_UntilTheViewerRemovesIt()
    {
        var lucas = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
        var mayra = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        await AddGameAsync(lucas, 7007, "Reaja Aqui", GameStatus.WantToPlay);

        async Task<GetFriendsFeed.Activity> ActivityAsync() =>
            (await mayra.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed"))!.Items.First(i => i.GameTitle == "Reaja Aqui");

        async Task<HttpStatusCode> ReactAsync(Guid activityId, string? reaction) =>
            (await mayra.PutAsJsonAsync("/api/friends/feed/reactions",
                new ReactToActivity.Request(activityId, GetFriendsFeed.AddedToWantToPlay, reaction))).StatusCode;

        var activity = await ActivityAsync();
        Assert.That(activity.Reactions, Is.Null);

        Assert.That(await ReactAsync(activity.Id, "gg"), Is.EqualTo(HttpStatusCode.NoContent));
        Assert.That(await ReactAsync(activity.Id, "skill-issue"), Is.EqualTo(HttpStatusCode.NoContent));
        var reactions = (await ActivityAsync()).Reactions!;
        Assert.That(reactions.Select(r => (r.Key, r.IsViewer)), Is.EqualTo([("skill-issue", true)]));

        Assert.That(await ReactAsync(activity.Id, null), Is.EqualTo(HttpStatusCode.NoContent));
        Assert.That((await ActivityAsync()).Reactions, Is.Null);
    }

    [Test]
    public async Task Reaction_IsNotInheritedByTheNextPause()
    {
        var lucas = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
        var mayra = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        var game = await AddGameAsync(lucas, 7009, "Pausa Dupla", GameStatus.Playing);
        await ChangeStatusAsync(lucas, game.GameId, GameStatus.Paused, "Travei");

        async Task<GetFriendsFeed.Activity> PauseAsync() =>
            (await mayra.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed"))!
                .Items.Single(i => i.GameId == game.GameId && i.Action == GetFriendsFeed.PausedGame);

        var first = await PauseAsync();
        await mayra.PutAsJsonAsync("/api/friends/feed/reactions",
            new ReactToActivity.Request(first.Id, first.Action, "f"));
        Assert.That((await PauseAsync()).Reactions, Has.Count.EqualTo(1));

        await ChangeStatusAsync(lucas, game.GameId, GameStatus.Playing);
        await ChangeStatusAsync(lucas, game.GameId, GameStatus.Paused, "Travei de novo");

        Assert.That((await PauseAsync()).Reactions, Is.Null);
    }

    [Test]
    public async Task Reaction_IsDeletedWithItsSessionAndRun()
    {
        var lucas = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
        var mayra = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        var game = await AddGameAsync(lucas, 7010, "Vai Sumir", GameStatus.Playing);
        await LogSessionAsync(lucas, game.GameId, 30, "Some depois");
        var items = (await mayra.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed"))!
            .Items.Where(i => i.GameId == game.GameId).ToList();
        foreach (var item in items)
        {
            await mayra.PutAsJsonAsync("/api/friends/feed/reactions",
                new ReactToActivity.Request(item.Id, item.Action, "gg"));
        }

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        Assert.That(db.FeedReactions.Count(), Is.EqualTo(2));

        var run = items.Single(i => i.Action == GetFriendsFeed.StartedGame);
        var deleted = await lucas.DeleteAsync($"/api/runs/{run.Id}");

        Assert.That(deleted.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That(db.FeedReactions.Count(), Is.Zero);
    }

    [Test]
    public async Task Reaction_RejectsUnknownPhrase_AndActivityOutsideFriends()
    {
        var lucas = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
        var mayra = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        await AddGameAsync(lucas, 7008, "Sem Reação", GameStatus.WantToPlay);
        var activity = (await mayra.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed"))!
            .Items.First(i => i.GameTitle == "Sem Reação");

        var unknown = await mayra.PutAsJsonAsync("/api/friends/feed/reactions",
            new ReactToActivity.Request(activity.Id, activity.Action, "inventada"));
        var outside = await mayra.PutAsJsonAsync("/api/friends/feed/reactions",
            new ReactToActivity.Request(Guid.CreateVersion7(), activity.Action, "gg"));

        Assert.That(unknown.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        Assert.That(outside.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    [Test]
    public async Task Reaction_ShowsOwnActivity_AndKeepsOneNoticeWhileItLasts()
    {
        var lucas = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
        var mayra = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        await AddGameAsync(lucas, 7012, "Me Avise", GameStatus.WantToPlay);

        async Task<GetFriendsFeed.Activity?> OwnAsync() =>
            (await lucas.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed"))!
                .Items.SingleOrDefault(i => i.GameTitle == "Me Avise");

        async Task<IReadOnlyList<NotificationItemDto>> NoticesAsync() =>
            [.. (await lucas.GetFromJsonAsync<NotificationsResponseDto>("/api/notifications"))!
                .Items.Where(n => n.Type == nameof(NotificationType.ActivityReaction))];

        var activity = (await mayra.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed"))!
            .Items.Single(i => i.GameTitle == "Me Avise");
        Assert.That(await OwnAsync(), Is.Null);

        async Task ReactAsync(string? reaction) =>
            await mayra.PutAsJsonAsync("/api/friends/feed/reactions",
                new ReactToActivity.Request(activity.Id, activity.Action, reaction));

        await ReactAsync("gg");
        await ReactAsync("skill-issue");

        Assert.That((await OwnAsync())!.IsViewer, Is.True);
        var notice = (await NoticesAsync()).Single();
        Assert.That((notice.ReferenceId, notice.ReferenceKind), Is.EqualTo((activity.Id, activity.Action)));
        Assert.That(notice.Message, Is.EqualTo("reagiu “Skill issue” quando você quis jogar Me Avise."));

        await ReactAsync(null);

        Assert.That(await NoticesAsync(), Is.Empty);
        Assert.That(await OwnAsync(), Is.Null);
    }

    [Test]
    public async Task Reaction_DoesNotNotify_WhenTheOwnerTurnedItOff()
    {
        var lucas = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
        var mayra = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        await AddGameAsync(lucas, 7013, "Fica Quieto", GameStatus.WantToPlay);
        var saved = await lucas.PutAsJsonAsync("/api/account/notifications", new UpdateNotifications.Request(false));
        var activity = (await mayra.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed"))!
            .Items.Single(i => i.GameTitle == "Fica Quieto");

        await mayra.PutAsJsonAsync("/api/friends/feed/reactions",
            new ReactToActivity.Request(activity.Id, activity.Action, "gg"));

        Assert.That(saved.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        Assert.That(db.Notifications.Count(n => n.Type == NotificationType.ActivityReaction), Is.Zero);
        Assert.That(db.FeedReactions.Count(), Is.EqualTo(1));
    }

    [Test]
    public async Task ErasingAnAccount_WithReactionsOnBothSides_KeepsTheRemainingNotice()
    {
        var lucas = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
        var mayra = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        var game = await AddGameAsync(lucas, 7014, "Vai Embora", GameStatus.Playing);
        await LogSessionAsync(lucas, game.GameId, 30, "Nota");
        var session = (await mayra.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed"))!
            .Items.Single(i => i.GameId == game.GameId && i.Action == GetFriendsFeed.LoggedSession);
        await mayra.PutAsJsonAsync("/api/friends/feed/reactions",
            new ReactToActivity.Request(session.Id, session.Action, "gg"));

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var third = User.Create("Terceira", "terceira", "terceira@spearow.app", DateTimeOffset.UtcNow);
        db.Users.Add(third);
        db.FeedReactions.Add(FeedReaction.Create(
            third.Id, session.Id, session.Action, "f", DateTimeOffset.UtcNow.AddMinutes(1)));
        var notice = db.Notifications.Single(n => n.ReferenceId == session.Id);
        notice.Rewrite(third.Id, "antigo");
        await db.SaveChangesAsync();

        async Task EraseAsync(Guid userId)
        {
            using var fresh = _factory.Services.CreateScope();
            var context = fresh.ServiceProvider.GetRequiredService<AppDbContext>();
            await AccountEraser.EraseAsync(
                context,
                fresh.ServiceProvider.GetRequiredService<MediaStore>(),
                context.Users.Single(u => u.Id == userId),
                DateTimeOffset.UtcNow,
                CancellationToken.None);
        }

        await EraseAsync(third.Id);

        var kept = db.Notifications.AsNoTracking().Single(n => n.ReferenceId == session.Id);
        Assert.That(kept.ActorUserId, Is.EqualTo(DatabaseSeeder.DefaultPlayerId));
        Assert.That(kept.Message, Is.EqualTo("reagiu “GG” quando você jogou Vai Embora."));

        await EraseAsync(DatabaseSeeder.SecondaryPlayerId);

        Assert.That(db.Users.Any(u => u.Id == DatabaseSeeder.SecondaryPlayerId), Is.False);
        Assert.That(db.FeedReactions.Count(), Is.Zero);
    }

    [Test]
    public async Task Reaction_FromAFriendWhoHidesActivity_StillShowsToTheOwner()
    {
        var lucas = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
        var mayra = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        await AddGameAsync(lucas, 7015, "Escondida Reage", GameStatus.WantToPlay);
        var activity = (await mayra.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed"))!
            .Items.Single(i => i.GameTitle == "Escondida Reage");
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var hidden = db.Users.Single(u => u.Id == DatabaseSeeder.DefaultPlayerId);
            hidden.UpdatePrivacy(true, true, false, true, hidden.FriendListVisibility);
            await db.SaveChangesAsync();
        }

        await mayra.PutAsJsonAsync("/api/friends/feed/reactions",
            new ReactToActivity.Request(activity.Id, activity.Action, "gg"));

        var own = (await lucas.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed"))!
            .Items.Single(i => i.GameTitle == "Escondida Reage");
        Assert.That(own.Reactions!.Single().UserId, Is.EqualTo(DatabaseSeeder.DefaultPlayerId));
    }

    [Test]
    public async Task Reaction_RejectsActionThatDidNotHappen()
    {
        var lucas = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
        var mayra = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        await AddGameAsync(lucas, 7011, "Só Desejado", GameStatus.WantToPlay);
        var activity = (await mayra.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed"))!
            .Items.Single(i => i.GameTitle == "Só Desejado");

        var paused = await mayra.PutAsJsonAsync("/api/friends/feed/reactions",
            new ReactToActivity.Request(activity.Id, GetFriendsFeed.PausedGame, "gg"));

        Assert.That(paused.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    [Test]
    public async Task Feed_ShowsStartedGame_UntilItGoesBackToWantToPlay()
    {
        var lucas = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
        var mayra = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        var game = await AddGameAsync(lucas, 7006, "Comecei Este", GameStatus.WantToPlay);

        async Task<IReadOnlyList<string>> ActionsAsync()
        {
            var feed = await mayra.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed");
            return [.. feed!.Items.Where(i => i.GameId == game.GameId).Select(i => i.Action)];
        }

        await ChangeStatusAsync(lucas, game.GameId, GameStatus.Playing);
        Assert.That(await ActionsAsync(), Is.EqualTo([GetFriendsFeed.StartedGame]));

        await ChangeStatusAsync(lucas, game.GameId, GameStatus.WantToPlay);
        Assert.That(await ActionsAsync(), Is.EqualTo([GetFriendsFeed.AddedToWantToPlay]));
    }

    [Test]
    public async Task Feed_ShowsPause_OnlyWithNote()
    {
        var lucas = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
        var mayra = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        var silent = await AddGameAsync(lucas, 7007, "Pausa Muda", GameStatus.Playing);
        var noted = await AddGameAsync(lucas, 7008, "Pausa Com Recado", GameStatus.Playing);
        await ChangeStatusAsync(lucas, silent.GameId, GameStatus.Paused);
        await ChangeStatusAsync(lucas, noted.GameId, GameStatus.Paused, "Travei no chefe");

        var feed = await mayra.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed");

        var pause = feed!.Items.Single(i => i.Action == GetFriendsFeed.PausedGame);
        Assert.That((pause.GameId, pause.CheckpointNote), Is.EqualTo((noted.GameId, "Travei no chefe")));
    }

    [Test]
    public async Task Feed_TellsCompletionTier_AndWhoElseCompletedOrWants()
    {
        var lucas = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
        var mayra = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        await AddGameAsync(mayra, 7009, "Zerado Pelos Dois", GameStatus.Completed);
        await AddGameAsync(lucas, 7009, "Zerado Pelos Dois", GameStatus.Completed);
        await AddGameAsync(mayra, 7010, "Na Fila Dos Dois", GameStatus.WantToPlay);
        await AddGameAsync(lucas, 7010, "Na Fila Dos Dois", GameStatus.WantToPlay);
        await AddGameAsync(lucas, 7011, "So Dele", GameStatus.WantToPlay);

        var feed = await mayra.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed");

        var completed = feed!.Items.Single(i => i.Action == GetFriendsFeed.CompletedGame);
        Assert.That(completed.CompletionTier, Is.EqualTo(nameof(CompletionTier.MainStory)));
        Assert.That(completed.Also!.Select(p => (p.UserId, p.IsViewer)), Is.EqualTo([(DatabaseSeeder.DefaultPlayerId, true)]));
        Assert.That(feed.Items.Single(i => i.GameTitle == "Na Fila Dos Dois").Also!.Single().IsViewer, Is.True);
        Assert.That(feed.Items.Single(i => i.GameTitle == "So Dele").Also, Is.Null);
    }

    [Test]
    public async Task Feed_IgnoresActivitiesOlderThanTwoWeeks()
    {
        var lucas = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
        var mayra = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        var game = await AddGameAsync(lucas, 7005, "Jogo Antigo", GameStatus.Playing);

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.GameSessions.Add(GameSession.Create(
                DatabaseSeeder.SecondaryPlayerId, game.GameId, 30, DateTimeOffset.UtcNow.AddDays(-15)));
            await db.SaveChangesAsync();
        }

        var feed = await mayra.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed");

        Assert.That(
            feed!.Items.Where(i => i.GameId == game.GameId && i.Action == GetFriendsFeed.LoggedSession), Is.Empty);
    }

    [Test]
    public async Task Feed_RequiresAuthentication_AndIsEmptyWithoutFriends()
    {
        var anonymous = await _factory.CreateClient().GetAsync("/api/friends/feed");
        Assert.That(anonymous.StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));

        var ghost = _factory.CreateAuthenticatedClient(Guid.CreateVersion7(), "ninguem");
        Assert.That((await ghost.GetAsync("/api/friends/feed")).StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));

        var loner = User.Create("Sem Amigos", "semamigos", "semamigos@spearow.app", DateTimeOffset.UtcNow);
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.Users.Add(loner);
            await db.SaveChangesAsync();
        }

        var stranger = _factory.CreateAuthenticatedClient(loner.Id, "semamigos");
        var feed = await stranger.GetFromJsonAsync<GetFriendsFeed.Response>("/api/friends/feed");
        Assert.That(feed!.Items, Is.Empty);
    }

    [Test]
    public async Task FriendShelf_ReturnsSlimItemForPlayingAndPaused()
    {
        var lucas = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
        var mayra = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var game = await AddGameAsync(lucas, 7003, "Replay Em Andamento", GameStatus.Completed);
        await LogSessionAsync(lucas, game.GameId, 45, "Nota da run 1");
        var replay = await lucas.PostAsJsonAsync(
            $"/api/shelf/{game.Id}/replays",
            new RegisterReplay.Request("PC", GameStatus.Playing));
        Assert.That(replay.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var untouched = await AddGameAsync(lucas, 7004, "Sem Sessao", GameStatus.Paused);

        var json = await mayra.GetFromJsonAsync<JsonElement>("/api/profiles/lucas/shelf");
        var items = json.GetProperty("items").EnumerateArray().ToList();
        JsonElement Item(Guid gameId) => items.Single(i => i.GetProperty("gameId").GetGuid() == gameId);

        var active = Item(game.GameId);
        Assert.That(
            active.EnumerateObject().Select(p => p.Name),
            Is.EquivalentTo(
            [
                "gameId", "userGameId", "title", "coverUrl", "status", "lastCheckpointNote",
                "lastSessionDate", "platform", "runNumber", "isReplay"
            ]),
            "A run atual ainda não tem sessões, então totalMinutes é omitido.");
        Assert.That(active.GetProperty("runNumber").GetInt32(), Is.EqualTo(2));
        Assert.That(active.GetProperty("isReplay").GetBoolean(), Is.True);
        Assert.That(active.GetProperty("lastCheckpointNote").GetString(), Is.EqualTo("Nota da run 1"));

        await LogSessionAsync(lucas, game.GameId, 60, "Nota da run 2");
        json = await mayra.GetFromJsonAsync<JsonElement>("/api/profiles/lucas/shelf");
        items = [.. json.GetProperty("items").EnumerateArray()];

        active = Item(game.GameId);
        Assert.That(active.GetProperty("totalMinutes").GetInt32(), Is.EqualTo(60));
        Assert.That(active.GetProperty("lastCheckpointNote").GetString(), Is.EqualTo("Nota da run 2"));
        Assert.That(active.GetProperty("lastSessionDate").ValueKind, Is.EqualTo(JsonValueKind.String));
        Assert.That(Item(untouched.GameId).TryGetProperty("totalMinutes", out _), Is.False);
    }

    [Test]
    public async Task ResyncPlatforms_AddsMissingXbox360_WithoutDroppingExistingPlatforms()
    {
        _ = _factory.CreateClient();
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var game = Game.Create(847, "Resident Evil 5", "re5", null, 2009, officialPlatforms: ["PC", "PS3"]);
        db.Games.Add(game);
        await db.SaveChangesAsync();

        var updated = await ResyncPlatforms.RunAsync(db, new FakeCatalogProvider(), CancellationToken.None);

        Assert.That(updated, Is.EqualTo(1));
        Assert.That(game.OfficialPlatforms, Is.EqualTo(["PC", "PS3", "Xbox 360"]));
    }

    private static async Task<AddGameToShelf.Response> AddGameAsync(
        HttpClient client,
        int igdbId,
        string title,
        GameStatus status)
    {
        var response = await client.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(
                igdbId, title, $"jogo-{igdbId}", null, 2020,
                Platform: "PS5", Status: status));
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        return (await response.Content.ReadFromJsonAsync<AddGameToShelf.Response>())!;
    }

    private static async Task ChangeStatusAsync(
        HttpClient client,
        Guid gameId,
        GameStatus status,
        string? note = null)
    {
        var response = await client.PatchAsJsonAsync(
            $"/api/shelf/{gameId}/status",
            new UpdateShelfStatus.Request(status, Platform: "PS5", CheckpointNote: note));
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));
    }

    private static async Task LogSessionAsync(HttpClient client, Guid gameId, int minutes, string note)
    {
        var response = await client.PostAsJsonAsync(
            "/api/sessions",
            new SessionPost(ShelfEntryId: gameId, DurationMinutes: minutes, CheckpointNote: note));
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Created));
    }

    private sealed class FakeCatalogProvider : IGameCatalogProvider
    {
        public Task<IReadOnlyList<CatalogGameDto>> SearchAsync(string query, CancellationToken ct) =>
            throw new NotSupportedException();

        public Task<IReadOnlyList<GenreDiscoverySectionDto>> DiscoverByGenreAsync(CancellationToken ct) =>
            throw new NotSupportedException();

        public Task<IReadOnlyList<CatalogGameDto>> GetByIdsAsync(IEnumerable<int> igdbIds, CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<CatalogGameDto>>(
                [new CatalogGameDto(847, "Resident Evil 5", "re5", null, 2009, Platforms: ["Xbox 360", "PC"])]);
    }
}
