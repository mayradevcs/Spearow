using System.Net;
using System.Net.Http.Json;
using Api.Features.Games;
using Api.Features.Sessions;
using Api.Features.Shelf;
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
public class ShelfAndSessionsIntegrationTests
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
    public async Task SearchGames_ValidatesMinLength_AndReturnsStubResultsWithoutPersisting()
    {
        var client = _factory.CreateClient();

        var shortQueryResp = await client.GetAsync("/api/games/search?q=a");
        Assert.That(shortQueryResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var searchResp = await client.GetAsync("/api/games/search?q=alan");
        Assert.That(searchResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var payload = await searchResp.Content.ReadFromJsonAsync<SearchGames.Response>();
        Assert.That(payload, Is.Not.Null);
        var alan = payload!.Items.Single(g => g.IgdbId == 185258 && g.Title == "Alan Wake 2");
        Assert.That(alan.Developer, Is.EqualTo("Remedy Entertainment"));
        Assert.That(alan.Themes, Is.Not.Null.And.Not.Empty);
        Assert.That(alan.GameModes ?? [], Does.Not.Contain("Single-player"));

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        Assert.That(await db.Games.AnyAsync(g => g.IgdbId == 185258), Is.False);
    }

    [Test]
    public async Task PostShelf_AddsGameInWantToPlay_AndGetShelfReturnsIt()
    {
        var client = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(185258, "Alan Wake 2", "alan-wake-2", null, 2023));

        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var created = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();
        Assert.That(created, Is.Not.Null);
        Assert.That(created!.Status, Is.EqualTo(GameStatus.WantToPlay));
        Assert.That(created.IgdbId, Is.EqualTo(185258));

        var duplicateResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(185258, "Alan Wake 2", "alan-wake-2", null, 2023));
        // Jogo em Quero Jogar não aceita nova run até a primeira ser iniciada.
        Assert.That(duplicateResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var shelf = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        Assert.That(shelf, Is.Not.Null);
        Assert.That(shelf!.Items.Any(s => s.GameId == created.GameId && s.Status == GameStatus.WantToPlay), Is.True);
    }

    [Test]
    public async Task DiscoverGames_PrefersLocalManualDurations_OverCatalogTimeToBeat()
    {
        var client = _factory.CreateClient();

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var eldenRing = await db.Games.SingleOrDefaultAsync(g => g.IgdbId == 119133);
            if (eldenRing is null)
            {
                eldenRing = Game.Create(119133, "Elden Ring", "elden-ring", null, 2022);
                db.Games.Add(eldenRing);
            }

            eldenRing.SetManualDurations(600, 900, 1200, DateTimeOffset.UtcNow);
            await db.SaveChangesAsync();
        }

        var payload = await client.GetFromJsonAsync<DiscoverGames.Response>("/api/games/discover");

        var games = payload!.Sections.SelectMany(s => s.Games).Where(g => g.IgdbId == 119133).ToList();
        Assert.That(games, Is.Not.Empty);
        foreach (var game in games)
        {
            Assert.That(game.DurationSource, Is.EqualTo("manual"));
            Assert.That(game.MainStoryMinutes, Is.EqualTo(600));
            Assert.That(game.ExplorerMinutes, Is.EqualTo(900));
            Assert.That(game.CompletionistMinutes, Is.EqualTo(1200));
            Assert.That(game.TimeToBeatNormallyMinutes, Is.Null);
        }
    }

    [Test]
    public async Task PostShelf_PersistsRichGameMetadataAndSelectedPlatform()
    {
        var client = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(
                IgdbId: 185258,
                Title: "Alan Wake 2",
                Slug: "alan-wake-2",
                CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co6jar.jpg",
                ReleaseYear: 2023,
                Genres: ["Aventura", "Shooter"],
                OfficialPlatforms: ["PC", "PS5"],
                TimeToBeatHastilyMinutes: 1140,
                TimeToBeatNormallyMinutes: 1500,
                TimeToBeatCompletelyMinutes: 2100,
                Summary: "Investigação sombria em Bright Falls.",
                Developer: "Remedy Entertainment",
                Platform: "PS5",
                Status: GameStatus.Playing,
                Themes: ["Terror", "Mistério"]));

        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var shelf = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        var item = shelf!.Items.Single(s => s.IgdbId == 185258);
        Assert.That(item.Platform, Is.EqualTo("PS5"));
        Assert.That(item.Genres, Is.EquivalentTo(new[] { "Aventura", "Shooter" }));
        Assert.That(item.OfficialPlatforms, Is.EquivalentTo(new[] { "PC", "PS5" }));
        // Jogo novo: os temas do catálogo vencem os enviados pelo cliente
        Assert.That(item.Themes, Is.EquivalentTo(new[] { "Terror", "Suspense", "Mistério" }));
        Assert.That(item.TimeToBeatNormallyMinutes, Is.EqualTo(1500));
        Assert.That(item.Developer, Is.EqualTo("Remedy Entertainment"));
    }

    [Test]
    public async Task PostSessions_PromotesWantToPlayToPlaying_AndUpdatesLastCheckpointNote()
    {
        var client = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        await client.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(215206, "Silent Hill 2", "silent-hill-2", null, 2024));

        var sessionResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new SessionPost(
                IgdbId: 215206,
                Title: "Silent Hill 2",
                Slug: "silent-hill-2",
                CoverUrl: null,
                ReleaseYear: 2024,
                DurationMinutes: 90,
                CheckpointNote: "Cheguei no hospital e peguei a chave"));

        Assert.That(sessionResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var sessionDto = await sessionResp.Content.ReadFromJsonAsync<LogSession.Response>();
        Assert.That(sessionDto, Is.Not.Null);
        Assert.That(sessionDto!.Status, Is.EqualTo(GameStatus.Playing));
        Assert.That(sessionDto.LastCheckpointNote, Is.EqualTo("Cheguei no hospital e peguei a chave"));

        var shelf = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        var item = shelf!.Items.Single(s => s.IgdbId == 215206);
        Assert.That(item.Status, Is.EqualTo(GameStatus.Playing));
        Assert.That(item.LastCheckpointNote, Is.EqualTo("Cheguei no hospital e peguei a chave"));
    }

    [Test]
    public async Task PostSessions_OnCompletedGame_KeepsCompletedStatus()
    {
        var client = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(7599, "Life is Strange", "life-is-strange", null, 2015));
        var added = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();

        var patchResp = await client.PatchAsJsonAsync(
            $"/api/shelf/{added!.GameId}/status",
            new UpdateShelfStatus.Request(GameStatus.Completed, Platform: "PC"));
        Assert.That(patchResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var sessionResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new SessionPost(
                IgdbId: 7599,
                Title: "Life is Strange",
                Slug: "life-is-strange",
                CoverUrl: null,
                ReleaseYear: 2015,
                DurationMinutes: 60,
                CheckpointNote: "Replay do episódio 1"));

        Assert.That(sessionResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var sessionDto = await sessionResp.Content.ReadFromJsonAsync<LogSession.Response>();
        Assert.That(sessionDto!.Status, Is.EqualTo(GameStatus.Completed));
        Assert.That(sessionDto.LastCheckpointNote, Is.EqualTo("Replay do episódio 1"));
    }

    [Test]
    public async Task PostSessions_RejectsInvalidDuration_OrCheckpointOver140Characters()
    {
        var client = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var shortDurationResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new SessionPost(
                IgdbId: 204350,
                Title: "The Last of Us Part I",
                Slug: "the-last-of-us-part-i",
                CoverUrl: null,
                ReleaseYear: 2022,
                DurationMinutes: 10,
                CheckpointNote: "Muito curto"));
        Assert.That(shortDurationResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var longNoteResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new SessionPost(
                IgdbId: 204350,
                Title: "The Last of Us Part I",
                Slug: "the-last-of-us-part-i",
                CoverUrl: null,
                ReleaseYear: 2022,
                DurationMinutes: 45,
                CheckpointNote: new string('a', 141)));
        Assert.That(longNoteResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }

    [Test]
    public async Task PostShelf_CanAddDirectlyAsCompletedWithYearAndPlatform_AndValidatesYear()
    {
        var client = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(
                IgdbId: 11169,
                Title: "Chrono Trigger",
                Slug: "chrono-trigger",
                CoverUrl: null,
                ReleaseYear: 1995,
                Platform: "Emulador",
                Status: GameStatus.Completed,
                CompletionYear: 2024));

        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var created = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();
        Assert.That(created, Is.Not.Null);
        Assert.That(created!.Status, Is.EqualTo(GameStatus.Completed));
        Assert.That(created.Platform, Is.EqualTo("Emulador"));
        Assert.That(created.CompletionYear, Is.EqualTo(2024));

        var shelf = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        var item = shelf!.Items.Single(s => s.IgdbId == 11169);
        Assert.That(item.Status, Is.EqualTo(GameStatus.Completed));
        Assert.That(item.Platform, Is.EqualTo("Emulador"));
        Assert.That(item.CompletionYear, Is.EqualTo(2024));

        var invalidYearResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(
                IgdbId: 14593,
                Title: "Hollow Knight",
                Slug: "hollow-knight",
                CoverUrl: null,
                ReleaseYear: 2017,
                Platform: "PC",
                Status: GameStatus.Completed,
                CompletionYear: 2010));
        Assert.That(invalidYearResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }

    [Test]
    public async Task PatchShelfStatus_UpdatesCompletionYearAndPlatform_AndClearsYearWhenMovedBack()
    {
        var client = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(119134, "Elden Ring", "elden-ring", null, 2022, Platform: "PC"));
        var added = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();

        var completeResp = await client.PatchAsJsonAsync(
            $"/api/shelf/{added!.GameId}/status",
            new UpdateShelfStatus.Request(GameStatus.Completed, CompletionYear: 2025, Platform: "PS5"));

        Assert.That(completeResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var completed = await completeResp.Content.ReadFromJsonAsync<UpdateShelfStatus.Response>();
        Assert.That(completed!.Status, Is.EqualTo(GameStatus.Completed));
        Assert.That(completed.CompletionYear, Is.EqualTo(2025));
        Assert.That(completed.Platform, Is.EqualTo("PS5"));

        var reopenResp = await client.PatchAsJsonAsync(
            $"/api/shelf/{added.GameId}/status",
            new UpdateShelfStatus.Request(GameStatus.Playing));
        Assert.That(reopenResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var reopened = await reopenResp.Content.ReadFromJsonAsync<UpdateShelfStatus.Response>();
        Assert.That(reopened!.Status, Is.EqualTo(GameStatus.Playing));
        Assert.That(reopened.CompletionYear, Is.Null);
    }

    [Test]
    public async Task PatchShelfStatus_ToPaused_SavesFarewellCheckpoint_PreservesWhenNull_ValidatesLength_AndResumesOnSession()
    {
        var client = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(119134, "Elden Ring", "elden-ring", null, 2022, Platform: "PC", Status: GameStatus.Playing));
        var added = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();

        // Pausar com checkpoint de despedida
        var pauseResp = await client.PatchAsJsonAsync(
            $"/api/shelf/{added!.GameId}/status",
            new UpdateShelfStatus.Request(
                GameStatus.Paused,
                CheckpointNote: "  Parei antes da dungeon de água — falta pegar a chave azul  "));
        Assert.That(pauseResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var paused = await pauseResp.Content.ReadFromJsonAsync<UpdateShelfStatus.Response>();
        Assert.That(paused!.Status, Is.EqualTo(GameStatus.Paused));
        Assert.That(paused.LastCheckpointNote, Is.EqualTo("Parei antes da dungeon de água — falta pegar a chave azul"));

        var shelf = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        var item = shelf!.Items.Single(s => s.GameId == added.GameId);
        Assert.That(item.Status, Is.EqualTo(GameStatus.Paused));
        Assert.That(item.LastCheckpointNote, Is.EqualTo("Parei antes da dungeon de água — falta pegar a chave azul"));
        Assert.That(item.PauseNoteAt, Is.Not.Null);
        Assert.That(item.NoteFromSlot, Is.False);

        // Pausar sem nota preserva o checkpoint anterior
        var pauseAgainResp = await client.PatchAsJsonAsync(
            $"/api/shelf/{added.GameId}/status",
            new UpdateShelfStatus.Request(GameStatus.Paused, CheckpointNote: null));
        Assert.That(pauseAgainResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var pausedAgain = await pauseAgainResp.Content.ReadFromJsonAsync<UpdateShelfStatus.Response>();
        Assert.That(pausedAgain!.LastCheckpointNote, Is.EqualTo("Parei antes da dungeon de água — falta pegar a chave azul"));

        // Checkpoint > 140 chars retorna 400 BadRequest
        var oversizedResp = await client.PatchAsJsonAsync(
            $"/api/shelf/{added.GameId}/status",
            new UpdateShelfStatus.Request(GameStatus.Paused, CheckpointNote: new string('a', 141)));
        Assert.That(oversizedResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        // Registrar sessão retoma Paused -> Playing
        var resumeResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new SessionPost(
                IgdbId: 119133,
                Title: "Elden Ring",
                Slug: "elden-ring",
                CoverUrl: null,
                ReleaseYear: 2022,
                DurationMinutes: 60,
                CheckpointNote: "Peguei a chave azul e avancei"));
        Assert.That(resumeResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var resumed = await resumeResp.Content.ReadFromJsonAsync<LogSession.Response>();
        Assert.That(resumed!.Status, Is.EqualTo(GameStatus.Playing));
        Assert.That(resumed.LastCheckpointNote, Is.EqualTo("Peguei a chave azul e avancei"));

        // A nota da sessão substitui a de pausa e passa a ser do save slot
        var shelfAfter = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        var itemAfter = shelfAfter!.Items.Single(s => s.LastCheckpointNote == "Peguei a chave azul e avancei");
        Assert.That(itemAfter.PauseNoteAt, Is.Null);
        Assert.That(itemAfter.NoteFromSlot, Is.True);
    }

    [Test]
    public async Task GetGameSessions_ReturnsSessionsInChronologicalOrder_AndBlocksIdor()
    {
        var clientA = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        var clientB = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");

        var addResp = await clientA.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(119134, "Elden Ring", "elden-ring", null, 2022, Platform: "PC"));
        var added = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();

        var day1 = new DateTimeOffset(2026, 12, 1, 20, 0, 0, TimeSpan.Zero);
        var day2 = new DateTimeOffset(2026, 12, 2, 20, 0, 0, TimeSpan.Zero);
        var day3 = new DateTimeOffset(2026, 12, 3, 20, 0, 0, TimeSpan.Zero);

        // Registra fora de ordem cronológica: Dia 2, Dia 1, Dia 3
        await clientA.PostAsJsonAsync("/api/sessions", new SessionPost(
            119134, "Elden Ring", "elden-ring", null, 2022, 90, day2, "Dia 2: Derrotei Margit"));
        await clientA.PostAsJsonAsync("/api/sessions", new SessionPost(
            119134, "Elden Ring", "elden-ring", null, 2022, 60, day1, "Dia 1: Comecei, tutorial bem lento"));
        await clientA.PostAsJsonAsync("/api/sessions", new SessionPost(
            119134, "Elden Ring", "elden-ring", null, 2022, 120, day3, "Dia 3: Zerei no hard, final absurdo"));

        var timelineResp = await clientA.GetAsync($"/api/shelf/{added!.GameId}/sessions");
        Assert.That(timelineResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var timeline = await timelineResp.Content.ReadFromJsonAsync<GetGameSessions.Response>();

        Assert.That(timeline, Is.Not.Null);
        Assert.That(timeline!.SessionCount, Is.EqualTo(3));
        Assert.That(timeline.TotalMinutes, Is.EqualTo(270));
        Assert.That(timeline.Sessions.Select(s => s.CheckpointNote).ToList(), Is.EqualTo(new[]
        {
            "Dia 1: Comecei, tutorial bem lento",
            "Dia 2: Derrotei Margit",
            "Dia 3: Zerei no hard, final absurdo"
        }));

        // IDOR bloqueado para outro usuário
        var idorResp = await clientB.GetAsync($"/api/shelf/{added.GameId}/sessions");
        Assert.That(idorResp.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    [Test]
    public async Task PutSession_UpdatesDurationNoteAndDate_ResyncsLastCheckpoint_ValidatesBounds_AndBlocksIdor()
    {
        var clientA = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        var clientB = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");

        var addResp = await clientA.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(14594, "Hollow Knight", "hollow-knight", null, 2017));
        var added = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();

        var s1Resp = await clientA.PostAsJsonAsync("/api/sessions", new SessionPost(
            14594, "Hollow Knight", "hollow-knight", null, 2017, 60,
            new DateTimeOffset(2026, 12, 1, 18, 0, 0, TimeSpan.Zero), "Slot 1"));
        var s1 = await s1Resp.Content.ReadFromJsonAsync<LogSession.Response>();

        var s2Resp = await clientA.PostAsJsonAsync("/api/sessions", new SessionPost(
            14594, "Hollow Knight", "hollow-knight", null, 2017, 90,
            new DateTimeOffset(2026, 12, 2, 18, 0, 0, TimeSpan.Zero), "Slot 2"));
        var s2 = await s2Resp.Content.ReadFromJsonAsync<LogSession.Response>();

        // Edita última sessão -> atualiza TotalMinutes e LastCheckpointNote
        var editResp = await clientA.PutAsJsonAsync(
            $"/api/sessions/{s2!.SessionId}",
            new UpdateSession.Request(150, "  Slot 2 revisado  "));
        Assert.That(editResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var edited = await editResp.Content.ReadFromJsonAsync<UpdateSession.Response>();
        Assert.That(edited!.DurationMinutes, Is.EqualTo(150));
        Assert.That(edited.CheckpointNote, Is.EqualTo("Slot 2 revisado"));
        Assert.That(edited.TotalMinutes, Is.EqualTo(210));
        Assert.That(edited.LastCheckpointNote, Is.EqualTo("Slot 2 revisado"));

        // Limpa a nota da última sessão -> faz fallback para a nota da sessão anterior
        var clearResp = await clientA.PutAsJsonAsync(
            $"/api/sessions/{s2.SessionId}",
            new UpdateSession.Request(150, "   "));
        Assert.That(clearResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var cleared = await clearResp.Content.ReadFromJsonAsync<UpdateSession.Response>();
        Assert.That(cleared!.CheckpointNote, Is.Null);
        Assert.That(cleared.LastCheckpointNote, Is.EqualTo("Slot 1"));

        var shelf = await clientA.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        Assert.That(shelf!.Items.Single(x => x.GameId == added!.GameId).LastCheckpointNote, Is.EqualTo("Slot 1"));

        // Validações de limites
        var invalidShort = await clientA.PutAsJsonAsync(
            $"/api/sessions/{s1!.SessionId}",
            new UpdateSession.Request(10, "Curto"));
        Assert.That(invalidShort.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var invalidLong = await clientA.PutAsJsonAsync(
            $"/api/sessions/{s1.SessionId}",
            new UpdateSession.Request(60, new string('a', 141)));
        Assert.That(invalidLong.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        // IDOR
        var idorResp = await clientB.PutAsJsonAsync(
            $"/api/sessions/{s1.SessionId}",
            new UpdateSession.Request(60, "Hack"));
        Assert.That(idorResp.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    [Test]
    public async Task DeleteSession_RemovesSession_ResyncsLastCheckpointAndTotals_KeepsStatus_AndBlocksIdor()
    {
        var clientA = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        var clientB = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");

        var addResp = await clientA.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(250617, "Clair Obscur: Expedition 33", "expedition-33", null, 2025));
        var added = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();

        var s1Resp = await clientA.PostAsJsonAsync("/api/sessions", new SessionPost(
            250617, "Clair Obscur: Expedition 33", "expedition-33", null, 2025, 60,
            new DateTimeOffset(2026, 12, 1, 18, 0, 0, TimeSpan.Zero), "Ato I"));
        var s1 = await s1Resp.Content.ReadFromJsonAsync<LogSession.Response>();

        var s2Resp = await clientA.PostAsJsonAsync("/api/sessions", new SessionPost(
            250617, "Clair Obscur: Expedition 33", "expedition-33", null, 2025, 90,
            new DateTimeOffset(2026, 12, 2, 18, 0, 0, TimeSpan.Zero), "Ato II"));
        var s2 = await s2Resp.Content.ReadFromJsonAsync<LogSession.Response>();

        // IDOR
        var idorResp = await clientB.DeleteAsync($"/api/sessions/{s2!.SessionId}");
        Assert.That(idorResp.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));

        // Apaga sessão mais recente -> LastCheckpointNote volta para "Ato I"
        var del2Resp = await clientA.DeleteAsync($"/api/sessions/{s2.SessionId}");
        Assert.That(del2Resp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var del2 = await del2Resp.Content.ReadFromJsonAsync<DeleteSession.Response>();
        Assert.That(del2!.SessionCount, Is.EqualTo(1));
        Assert.That(del2.TotalMinutes, Is.EqualTo(60));
        Assert.That(del2.LastCheckpointNote, Is.EqualTo("Ato I"));

        // Apaga única sessão restante -> 0 sessões, LastCheckpointNote null, Status mantido Playing
        var del1Resp = await clientA.DeleteAsync($"/api/sessions/{s1!.SessionId}");
        Assert.That(del1Resp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var del1 = await del1Resp.Content.ReadFromJsonAsync<DeleteSession.Response>();
        Assert.That(del1!.SessionCount, Is.EqualTo(0));
        Assert.That(del1.TotalMinutes, Is.EqualTo(0));
        Assert.That(del1.LastCheckpointNote, Is.Null);

        var shelf = await clientA.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        var item = shelf!.Items.Single(x => x.GameId == added!.GameId);
        Assert.That(item.Status, Is.EqualTo(GameStatus.Playing));
        Assert.That(item.SessionCount, Is.EqualTo(0));
        Assert.That(item.LastCheckpointNote, Is.Null);
    }

    [Test]
    public async Task PostSessions_AcceptsShelfEntryIdPayload_FromFrontendModal()
    {
        var client = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(11169, "Chrono Trigger", "chrono-trigger", null, 1995));
        var added = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();

        var sessionResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new
            {
                shelfEntryId = added!.GameId,
                durationMinutes = 75,
                checkpointNote = "Via modal",
                platform = "SNES"
            });

        Assert.That(sessionResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var created = await sessionResp.Content.ReadFromJsonAsync<LogSession.Response>();
        Assert.That(created!.DurationMinutes, Is.EqualTo(75));
        Assert.That(created.CheckpointNote, Is.EqualTo("Via modal"));

        var timeline = await client.GetFromJsonAsync<GetGameSessions.Response>($"/api/shelf/{added.GameId}/sessions");
        Assert.That(timeline!.SessionCount, Is.EqualTo(1));
        Assert.That(timeline.Sessions[0].CheckpointNote, Is.EqualTo("Via modal"));
    }

    [Test]
    public async Task PostAndPatchShelf_PersistsPlayedPlatformAndReturnsGamePlatforms()
    {
        var client = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(
                IgdbId: 11169,
                Title: "Chrono Trigger",
                Slug: "chrono-trigger",
                CoverUrl: null,
                ReleaseYear: 1995,
                OfficialPlatforms: ["PC", "SNES", "GBA"],
                PlayedPlatform: "Emulador",
                Status: GameStatus.Playing));

        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var created = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();
        Assert.That(created, Is.Not.Null);
        Assert.That(created!.PlayedPlatform, Is.EqualTo("Emulador"));
        // Jogo já existe no catálogo: as plataformas do request não sobrescrevem as persistidas
        Assert.That(created.Platforms, Is.EqualTo(new[] { "PC", "DS" }));

        var shelf = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        var item = shelf!.Items.Single(s => s.IgdbId == 11169);
        Assert.That(item.PlayedPlatform, Is.EqualTo("Emulador"));
        Assert.That(item.Platforms, Is.EqualTo(new[] { "PC", "DS" }));

        var patchResp = await client.PatchAsJsonAsync(
            $"/api/shelf/{created.GameId}/status",
            new UpdateShelfStatus.Request(GameStatus.Playing, PlayedPlatform: "Retrô"));
        Assert.That(patchResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var updated = await patchResp.Content.ReadFromJsonAsync<UpdateShelfStatus.Response>();
        Assert.That(updated!.PlayedPlatform, Is.EqualTo("Retrô"));
    }

    [Test]
    public async Task GetShelf_ReturnsLocalGameMetadata_AndRealLastSessionDate()
    {
        var client = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        // Adiciona jogo com metadados mínimos; AddGameToShelf resolve metadados locais/catálogo na gravação
        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(185258, "Alan Wake 2", "alan-wake-2", null, 2023));
        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var playedAt = new DateTimeOffset(2026, 12, 10, 21, 30, 0, TimeSpan.Zero);
        var sessionResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new SessionPost(
                IgdbId: 185258,
                Title: "Alan Wake 2",
                Slug: "alan-wake-2",
                CoverUrl: null,
                ReleaseYear: 2023,
                DurationMinutes: 90,
                PlayedAt: playedAt,
                CheckpointNote: "Capítulo 2"));
        Assert.That(sessionResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var shelf = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        var item = shelf!.Items.Single(s => s.IgdbId == 185258);

        Assert.That(item.Status, Is.EqualTo(GameStatus.Playing));
        Assert.That(item.Developer, Is.EqualTo("Remedy Entertainment"));
        Assert.That(item.Genres, Is.EquivalentTo(new[] { "Aventura", "Shooter" }));
        Assert.That(item.Themes, Is.EquivalentTo(new[] { "Terror", "Suspense", "Mistério" }));
        Assert.That(item.Platforms, Is.EquivalentTo(new[] { "PC", "PS5" }));
        Assert.That(item.Summary, Is.Not.Null.And.Not.Empty);
        Assert.That(item.SessionCount, Is.EqualTo(1));
        Assert.That(item.TotalMinutes, Is.EqualTo(90));
        Assert.That(item.LastSessionDate, Is.EqualTo(playedAt));

        // Confirma que os dados estão persistidos no banco local sem depender de hidratação no GET /api/shelf
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var persisted = await db.Games.AsNoTracking().SingleAsync(g => g.IgdbId == 185258);
        Assert.That(persisted.Developer, Is.EqualTo("Remedy Entertainment"));
        Assert.That(persisted.Genres, Is.EquivalentTo(new[] { "Aventura", "Shooter" }));
    }

    [Test]
    public async Task PostShelfAndSessions_RejectsCommercialEditionTitlesAndVersionParents_WhileAllowingRemakes()
    {
        var client = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var limitedResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(
                IgdbId: 99001,
                Title: "The Legend of Zelda: Breath of the Wild - Limited Edition",
                Slug: "botw-limited-edition",
                CoverUrl: null,
                ReleaseYear: 2017));

        Assert.That(limitedResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        var limitedError = await limitedResp.Content.ReadFromJsonAsync<string>();
        Assert.That(limitedError, Is.EqualTo("Edições especiais devem ser registradas no jogo base."));

        var sessionEditionResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new SessionPost(
                IgdbId: 99002,
                Title: "Elden Ring - Collector's Edition",
                Slug: "elden-ring-collectors-edition",
                CoverUrl: null,
                ReleaseYear: 2022,
                DurationMinutes: 60));

        Assert.That(sessionEditionResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        var sessionError = await sessionEditionResp.Content.ReadFromJsonAsync<string>();
        Assert.That(sessionError, Is.EqualTo("Edições especiais devem ser registradas no jogo base."));

        using var customFactory = _factory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                var descriptor = services.SingleOrDefault(
                    d => d.ServiceType == typeof(IGameCatalogProvider));
                if (descriptor is not null) services.Remove(descriptor);

                services.AddSingleton<IGameCatalogProvider>(new FakeCatalogLookupProvider(
                [
                    new CatalogGameDto(
                        IgdbId: 88001,
                        Title: "The Legend of Zelda: Breath of the Wild",
                        Slug: "botw-limited-edition",
                        CoverUrl: null,
                        ReleaseYear: 2017,
                        VersionParentId: 7346,
                        GameType: 0),
                    new CatalogGameDto(
                        IgdbId: 88002,
                        Title: "Zelda Trilogy Bundle",
                        Slug: "zelda-trilogy-bundle",
                        CoverUrl: null,
                        ReleaseYear: 2017,
                        VersionParentId: null,
                        GameType: 3),
                    new CatalogGameDto(
                        IgdbId: 11165,
                        Title: "Final Fantasy VII Remake",
                        Slug: "final-fantasy-vii-remake",
                        CoverUrl: null,
                        ReleaseYear: 2020,
                        VersionParentId: null,
                        GameType: 8)
                ]));
            });
        });

        var customClient = customFactory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var versionParentResp = await customClient.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(
                IgdbId: 88001,
                Title: "The Legend of Zelda: Breath of the Wild",
                Slug: "botw-limited-edition",
                CoverUrl: null,
                ReleaseYear: 2017));

        Assert.That(versionParentResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        var versionParentError = await versionParentResp.Content.ReadFromJsonAsync<string>();
        Assert.That(versionParentError, Is.EqualTo("Edições especiais devem ser registradas no jogo base."));

        var bundleResp = await customClient.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(
                IgdbId: 88002,
                Title: "Zelda Trilogy Bundle",
                Slug: "zelda-trilogy-bundle",
                CoverUrl: null,
                ReleaseYear: 2017));

        Assert.That(bundleResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var remakeResp = await customClient.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(
                IgdbId: 11165,
                Title: "Final Fantasy VII Remake",
                Slug: "final-fantasy-vii-remake",
                CoverUrl: null,
                ReleaseYear: 2020));

        Assert.That(remakeResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        using var scope = customFactory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        Assert.That(await db.Games.AnyAsync(g => g.IgdbId == 99001 || g.IgdbId == 99002 || g.IgdbId == 88001 || g.IgdbId == 88002), Is.False);
        Assert.That(await db.Games.AnyAsync(g => g.IgdbId == 11165), Is.True);
    }

    [Test]
    public async Task SearchGames_DoesNotShortCircuitWhenFiveOrMoreLocalGamesExist_MergesDeduplicatesAndEnrichesShelfOnly()
    {
        var externalGames = new List<CatalogGameDto>
        {
            new(551, "God of War", "god-of-war-2005", "https://img/1.jpg", 2005, ["Ação & Combate"], ["PS2"]),
            new(552, "God of War II", "god-of-war-ii", "https://img/2.jpg", 2007, ["Ação & Combate"], ["PS2"]),
            new(553, "God of War III", "god-of-war-iii", "https://img/3.jpg", 2010, ["Ação & Combate"], ["PS3"]),
            new(19560, "God of War (2018)", "god-of-war-2018", "https://img/4.jpg", 2018, ["Ação & Combate"], ["PS4", "PC"]),
            new(112875, "God of War Ragnarök", "god-of-war-ragnarok", "https://img/5.jpg", 2022, ["Ação & Combate"], ["PS5", "PC"]),
            new(554, "God of War: Chains of Olympus", "god-of-war-chains-of-olympus", "https://img/6.jpg", 2008, ["Ação & Combate"], ["PSP"]),
            new(555, "God of War: Ghost of Sparta", "god-of-war-ghost-of-sparta", "https://img/7.jpg", 2010, ["Ação & Combate"], ["PSP"]),
            new(556, "God of War: Ascension", "god-of-war-ascension", "https://img/8.jpg", 2013, ["Ação & Combate"], ["PS3"])
        };
        var spyProvider = new SpySearchCatalogProvider(externalGames);

        await using var customFactory = _factory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                var descriptor = services.SingleOrDefault(d => d.ServiceType == typeof(IGameCatalogProvider));
                if (descriptor is not null) services.Remove(descriptor);
                services.AddSingleton<IGameCatalogProvider>(spyProvider);
            });
        });

        var client = customFactory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        // Seed 5 rich local games of the same franchise on the user's shelf
        foreach (var game in externalGames.Take(5))
        {
            var resp = await client.PostAsJsonAsync(
                "/api/shelf",
                new ShelfPost(
                    IgdbId: game.IgdbId,
                    Title: game.Title,
                    Slug: game.Slug,
                    CoverUrl: game.CoverUrl,
                    ReleaseYear: game.ReleaseYear ?? 2010,
                    Platform: game.Platforms![0],
                    Status: GameStatus.Completed,
                    CompletedYear: 2024,
                    Genres: game.Genres,
                    OfficialPlatforms: game.Platforms));
            Assert.That(resp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        }

        var search = await client.GetFromJsonAsync<SearchGames.Response>("/api/games/search?q=god%20of%20war");
        Assert.That(search, Is.Not.Null);
        Assert.That(spyProvider.SearchCallCount, Is.EqualTo(1));

        // All 8 unique games returned without duplicates
        Assert.That(search!.Items.Count, Is.EqualTo(8));
        Assert.That(search.Items.Select(i => i.IgdbId).Distinct().Count(), Is.EqualTo(8));

        // Shelf games carry UserGameId + Runs; non-shelf games have null UserGameId and empty Runs
        var shelfIgdbIds = externalGames.Take(5).Select(g => g.IgdbId).ToHashSet();
        foreach (var item in search.Items)
        {
            if (shelfIgdbIds.Contains(item.IgdbId))
            {
                Assert.That(item.UserGameId, Is.Not.Null, $"Expected UserGameId for shelf game {item.Title}");
                Assert.That(item.Runs, Is.Not.Empty, $"Expected Runs for shelf game {item.Title}");
            }
            else
            {
                Assert.That(item.UserGameId, Is.Null, $"Expected null UserGameId for non-shelf game {item.Title}");
                Assert.That(item.Runs, Is.Empty, $"Expected empty Runs for non-shelf game {item.Title}");
            }
        }
    }

    [Test]
    public async Task SearchGames_FallsBackToLocalGames_WhenExternalCatalogProviderFails()
    {
        var failingProvider = new FailingSearchCatalogProvider();

        await using var customFactory = _factory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                var descriptor = services.SingleOrDefault(d => d.ServiceType == typeof(IGameCatalogProvider));
                if (descriptor is not null) services.Remove(descriptor);
                services.AddSingleton<IGameCatalogProvider>(failingProvider);
            });
        });

        var client = customFactory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await _factory
            .CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra")
            .PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(
                IgdbId: 77701,
                Title: "Resident Evil 4",
                Slug: "resident-evil-4",
                CoverUrl: "https://img/re4.jpg",
                ReleaseYear: 2023,
                Platform: "PS5",
                Status: GameStatus.Completed,
                CompletedYear: 2024,
                Genres: ["Ação & Combate"],
                OfficialPlatforms: ["PS5", "PC"]));
        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var searchResp = await client.GetAsync("/api/games/search?q=resident%20evil");
        Assert.That(searchResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var payload = await searchResp.Content.ReadFromJsonAsync<SearchGames.Response>();
        Assert.That(payload, Is.Not.Null);
        Assert.That(payload!.Items.Any(i => i.IgdbId == 77701 && i.UserGameId is not null), Is.True);
    }

    [Test]
    public async Task SearchGames_DeduplicatesLocalAndExternalByNormalizedTitle_PreservingLocalShelfBadge()
    {
        var externalGames = new List<CatalogGameDto>
        {
            new(99552, "God of War II", "god-of-war-ii--1", "https://img/gow2-2009.jpg", 2009, ["Ação & Combate"], ["PS3"], GameType: 9),
            new(554, "God of War: Chains of Olympus", "god-of-war-chains-of-olympus", "https://img/coo.jpg", 2008, ["Ação & Combate"], ["PSP"]),
            new(555, "God of War: Ghost of Sparta", "god-of-war-ghost-of-sparta", "https://img/gos.jpg", 2010, ["Ação & Combate"], ["PSP"]),
            new(556, "God of War: Ascension", "god-of-war-ascension", "https://img/asc.jpg", 2013, ["Ação & Combate"], ["PS3"]),
            new(112875, "God of War Ragnarök", "god-of-war-ragnarok", "https://img/rag.jpg", 2022, ["Ação & Combate"], ["PS5", "PC"])
        };
        var spyProvider = new SpySearchCatalogProvider(externalGames);

        await using var customFactory = _factory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                var descriptor = services.SingleOrDefault(d => d.ServiceType == typeof(IGameCatalogProvider));
                if (descriptor is not null) services.Remove(descriptor);
                services.AddSingleton<IGameCatalogProvider>(spyProvider);
            });
        });

        var client = customFactory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await _factory
            .CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra")
            .PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(
                IgdbId: 552,
                Title: "God of War II",
                Slug: "god-of-war-ii",
                CoverUrl: "https://img/gow2-2007.jpg",
                ReleaseYear: 2007,
                Platform: "PS2",
                Status: GameStatus.Completed,
                CompletedYear: 2024,
                Genres: ["Ação & Combate"],
                OfficialPlatforms: ["PS2"]));
        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var search = await client.GetFromJsonAsync<SearchGames.Response>("/api/games/search?q=god%20of%20war");
        Assert.That(search, Is.Not.Null);

        // O remaster de 2009 é card próprio; o selo da estante fica só no original.
        Assert.That(search!.Items.Single(i => i.IgdbId == 99552).UserGameId, Is.Null);
        var gow2Items = search.Items.Where(i => i.IgdbId == 552).ToList();
        Assert.That(gow2Items, Has.Count.EqualTo(1));
        Assert.That(gow2Items[0].IgdbId, Is.EqualTo(552));
        Assert.That(gow2Items[0].ReleaseYear, Is.EqualTo(2007));
        Assert.That(gow2Items[0].UserGameId, Is.Not.Null);
        Assert.That(gow2Items[0].Runs, Is.Not.Null);
        Assert.That(gow2Items[0].Runs!.Any(r => r.Status == GameStatus.Completed), Is.True);

        Assert.That(search.Items.Any(i => i.Title == "God of War: Chains of Olympus"), Is.True);
        Assert.That(search.Items.Any(i => i.Title == "God of War: Ghost of Sparta"), Is.True);
        Assert.That(search.Items.Any(i => i.Title == "God of War: Ascension"), Is.True);
        Assert.That(search.Items.Any(i => i.Title == "God of War Ragnarök"), Is.True);
    }

    [Test]
    public async Task SearchGames_KeepsOriginalAndRemakeWithSameTitleFromDifferentYears()
    {
        var externalGames = new List<CatalogGameDto>
        {
            new(974, "Resident Evil 2", "resident-evil-2", "https://img/re2-1998.jpg", 1998, ["Aventura"], ["PS1"], GameType: 0),
            new(19686, "Resident Evil 2", "resident-evil-2--1", "https://img/re2-2019.jpg", 2019, ["Aventura"], ["PC", "PS4"], GameType: 8),
            new(99010, "Resident Evil HD Remaster", "resident-evil-hd-remaster", "https://img/re1-remaster.jpg", 2015, ["Aventura"], ["PC"], GameType: 9)
        };
        var spyProvider = new SpySearchCatalogProvider(externalGames);

        await using var customFactory = _factory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                var descriptor = services.SingleOrDefault(d => d.ServiceType == typeof(IGameCatalogProvider));
                if (descriptor is not null) services.Remove(descriptor);
                services.AddSingleton<IGameCatalogProvider>(spyProvider);
            });
        });

        var client = customFactory.CreateClient();
        var search = await client.GetFromJsonAsync<SearchGames.Response>("/api/games/search?q=resident%20evil");
        Assert.That(search, Is.Not.Null);
        Assert.That(search!.Items, Has.Count.EqualTo(3));
        Assert.That(search.Items.Select(i => (i.IgdbId, i.ReleaseYear)).ToArray(), Is.EqualTo(new[]
        {
            (974, (int?)1998),
            (19686, (int?)2019),
            (99010, (int?)2015)
        }));
    }

    [Test]
    public async Task UnreleasedGame_AllowsOnlyWantToPlay_AndRejectsOtherStatusesWithBadRequest()
    {
        var futureRelease = new DateTimeOffset(DateTimeOffset.UtcNow.Date.AddYears(2), TimeSpan.Zero);
        var externalGames = new List<CatalogGameDto>
        {
            new(
                IgdbId: 777900,
                Title: "Chrono Odyssey 2027",
                Slug: "chrono-odyssey-2027",
                CoverUrl: "https://img/chrono2027.jpg",
                ReleaseYear: futureRelease.Year,
                Genres: ["RPG"],
                Platforms: ["PC", "PS5"],
                GameType: 0,
                FirstReleaseDate: futureRelease,
                IsUnreleased: true)
        };
        var spyProvider = new SpySearchCatalogProvider(externalGames);

        await using var customFactory = _factory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                var descriptor = services.SingleOrDefault(d => d.ServiceType == typeof(IGameCatalogProvider));
                if (descriptor is not null) services.Remove(descriptor);
                services.AddSingleton<IGameCatalogProvider>(spyProvider);
            });
        });

        var client = customFactory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        var search = await client.GetFromJsonAsync<SearchGames.Response>("/api/games/search?q=chrono%20odyssey");
        Assert.That(search, Is.Not.Null);
        Assert.That(search!.Items, Has.Count.EqualTo(1));
        Assert.That(search.Items[0].IsUnreleased, Is.True);
        Assert.That(search.Items[0].FirstReleaseDate, Is.EqualTo(futureRelease));

        foreach (var blockedStatus in new[] { GameStatus.Playing, GameStatus.Paused, GameStatus.Completed })
        {
            var blockedAddResp = await client.PostAsJsonAsync(
                "/api/shelf",
                new ShelfPost(
                    IgdbId: 777900,
                    Title: "Chrono Odyssey 2027",
                    Slug: "chrono-odyssey-2027",
                    CoverUrl: "https://img/chrono2027.jpg",
                    ReleaseYear: futureRelease.Year,
                    Platform: "PS5",
                    Status: blockedStatus,
                    FirstReleaseDate: futureRelease));

            Assert.That(blockedAddResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        }

        var wantToPlayResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(
                IgdbId: 777900,
                Title: "Chrono Odyssey 2027",
                Slug: "chrono-odyssey-2027",
                CoverUrl: "https://img/chrono2027.jpg",
                ReleaseYear: futureRelease.Year,
                Platform: "PS5",
                Status: GameStatus.WantToPlay,
                FirstReleaseDate: futureRelease));

        Assert.That(wantToPlayResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var created = await wantToPlayResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();
        Assert.That(created, Is.Not.Null);
        Assert.That(created!.IsUnreleased, Is.True);
        Assert.That(created.FirstReleaseDate, Is.EqualTo(futureRelease));

        var shelf = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        var shelfItem = shelf!.Items.Single(i => i.IgdbId == 777900);
        Assert.That(shelfItem.IsUnreleased, Is.True);
        Assert.That(shelfItem.FirstReleaseDate, Is.EqualTo(futureRelease));

        foreach (var blockedStatus in new[] { GameStatus.Playing, GameStatus.Paused, GameStatus.Completed })
        {
            var patchResp = await client.PatchAsJsonAsync(
                $"/api/shelf/{created.GameId}/status",
                new UpdateShelfStatus.Request(blockedStatus));
            Assert.That(patchResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        }

        var sessionResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new SessionPost(
                ShelfEntryId: created.GameId,
                DurationMinutes: 60));
        Assert.That(sessionResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }

    [Test]
    public async Task SearchGames_WithRemakeIntent_PrioritizesRemakeOverLocalOriginal_AndMergesUpdatedPlatforms()
    {
        var externalGames = new List<CatalogGameDto>
        {
            new(975, "Resident Evil 3: Nemesis", "resident-evil-3-nemesis", "https://img/re3-1999.jpg", 1999, ["Aventura"], ["PS1"], GameType: 0),
            new(127029, "Resident Evil 3", "resident-evil-3--1", "https://img/re3-2020.jpg", 2020, ["Aventura"], ["PC", "PS4", "PS5"], GameType: 8)
        };
        var spyProvider = new SpySearchCatalogProvider(externalGames);

        await using var customFactory = _factory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                var descriptor = services.SingleOrDefault(d => d.ServiceType == typeof(IGameCatalogProvider));
                if (descriptor is not null) services.Remove(descriptor);
                services.AddSingleton<IGameCatalogProvider>(spyProvider);
            });
        });

        var client = customFactory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addOriginalResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(
                IgdbId: 975,
                Title: "Resident Evil 3: Nemesis",
                Slug: "resident-evil-3-nemesis",
                CoverUrl: "https://img/re3-1999.jpg",
                ReleaseYear: 1999,
                Platform: "PS1",
                Status: GameStatus.Completed,
                CompletedYear: 2024,
                Genres: ["Aventura"],
                OfficialPlatforms: ["PS1"]));
        Assert.That(addOriginalResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var search = await client.GetFromJsonAsync<SearchGames.Response>("/api/games/search?q=resident%20evil%203%20remake");
        Assert.That(search, Is.Not.Null);
        Assert.That(search!.Items, Has.Count.EqualTo(2));
        Assert.That(search.Items[0].IgdbId, Is.EqualTo(127029));
        Assert.That(search.Items[0].Title, Is.EqualTo("Resident Evil 3"));
        Assert.That(search.Items[0].ReleaseYear, Is.EqualTo(2020));
        Assert.That(search.Items[1].IgdbId, Is.EqualTo(975));
    }

    [Test]
    public async Task GetGameDetails_And_GetMyShelf_SyncAggregatedPlatformsToExistingSqliteGame()
    {
        var externalGames = new List<CatalogGameDto>
        {
            new(
                IgdbId: 9926192,
                Title: "The Last of Us Part II",
                Slug: "the-last-of-us-part-ii",
                CoverUrl: "https://img/tlou2.jpg",
                ReleaseYear: 2020,
                Genres: ["Aventura"],
                Platforms: ["PC", "PS5", "PS4"],
                Summary: "Ellie journey",
                Developer: "Naughty Dog",
                Themes: ["Ação"],
                FranchiseSlug: "the-last-of-us",
                FranchiseName: "The Last of Us",
                GameType: 0)
        };
        var lookupProvider = new FakeCatalogLookupProvider(externalGames);

        await using var customFactory = _factory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                var descriptor = services.SingleOrDefault(d => d.ServiceType == typeof(IGameCatalogProvider));
                if (descriptor is not null) services.Remove(descriptor);
                services.AddSingleton<IGameCatalogProvider>(lookupProvider);
            });
        });

        var client = customFactory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        using (var scope = customFactory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var game = Game.Create(
                igdbId: 9926192,
                title: "The Last of Us Part II",
                slug: "the-last-of-us-part-ii",
                coverUrl: "https://img/tlou2.jpg",
                releaseYear: 2020,
                genres: ["Aventura"],
                officialPlatforms: ["PS4"],
                summary: "Ellie journey",
                developer: "Naughty Dog",
                themes: ["Ação"],
                franchiseSlug: "the-last-of-us",
                franchiseName: "The Last of Us");
            db.Games.Add(game);
            db.UserGames.Add(UserGame.Create(
                DatabaseSeeder.DefaultPlayerId,
                game.Id,
                DateTimeOffset.UtcNow,
                GameStatus.Completed,
                "PS4",
                2020,
                2020));
            await db.SaveChangesAsync();
        }

        var initialShelf = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        Assert.That(initialShelf, Is.Not.Null);
        var initialItem = initialShelf!.Items.Single(i => i.IgdbId == 9926192);
        Assert.That(initialItem.OfficialPlatforms, Is.EqualTo(new[] { "PS4" }));

        // A primeira leitura só agenda a sincronização; a resposta seguinte já vem atualizada.
        await client.GetFromJsonAsync<GetGameDetails.Response>($"/api/games/{initialItem.GameId}");
        var details = await client.GetFromJsonAsync<GetGameDetails.Response>($"/api/games/{initialItem.GameId}");
        Assert.That(details, Is.Not.Null);
        Assert.That(details!.OfficialPlatforms, Is.EqualTo(new[] { "PC", "PS5", "PS4" }));

        var shelfAfterSync = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        Assert.That(shelfAfterSync, Is.Not.Null);
        var syncedItem = shelfAfterSync!.Items.Single(i => i.IgdbId == 9926192);
        Assert.That(syncedItem.OfficialPlatforms, Is.EqualTo(new[] { "PC", "PS5", "PS4" }));
    }

    [Test]
    public async Task NewGame_PrefersCatalogTitleAndCover_OverClientData_OnShelfAndSession()
    {
        var lookupProvider = new FakeCatalogLookupProvider(
        [
            new(660001, "Título do Catálogo A", "catalogo-a", "https://img/catalogo-a.jpg", 2020),
            new(660002, "Título do Catálogo B", "catalogo-b", "https://img/catalogo-b.jpg", 2021)
        ]);
        await using var customFactory = _factory.WithWebHostBuilder(builder =>
            builder.ConfigureServices(services =>
                services.AddSingleton<IGameCatalogProvider>(lookupProvider)));
        var client = customFactory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync("/api/shelf",
            new ShelfPost(660001, "Título do Cliente", "cliente-a", "https://img/cliente.jpg", 1999));
        var sessionResp = await client.PostAsJsonAsync("/api/sessions",
            new SessionPost(660002, "Título do Cliente", "cliente-b", "https://img/cliente.jpg", 1999, 60));

        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        Assert.That(sessionResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        using var scope = customFactory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var games = await db.Games.AsNoTracking()
            .Where(g => g.IgdbId == 660001 || g.IgdbId == 660002)
            .OrderBy(g => g.IgdbId)
            .Select(g => new { g.Title, g.CoverUrl })
            .ToListAsync();
        Assert.That(games.Select(g => (g.Title, g.CoverUrl)), Is.EqualTo(new[]
        {
            ("Título do Catálogo A", (string?)"https://img/catalogo-a.jpg"),
            ("Título do Catálogo B", (string?)"https://img/catalogo-b.jpg")
        }));
    }

    private sealed class SpySearchCatalogProvider(IReadOnlyList<CatalogGameDto> games) : IGameCatalogProvider
    {
        public int SearchCallCount { get; private set; }

        public Task<IReadOnlyList<CatalogGameDto>> SearchAsync(string query, CancellationToken ct)
        {
            SearchCallCount++;
            return Task.FromResult(games);
        }

        public Task<IReadOnlyList<GenreDiscoverySectionDto>> DiscoverByGenreAsync(CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<GenreDiscoverySectionDto>>([]);

        public Task<IReadOnlyList<CatalogGameDto>> GetByIdsAsync(IEnumerable<int> igdbIds, CancellationToken ct)
        {
            var ids = igdbIds.ToHashSet();
            IReadOnlyList<CatalogGameDto> matches = games.Where(g => ids.Contains(g.IgdbId)).ToList();
            return Task.FromResult(matches);
        }
    }

    private sealed class FailingSearchCatalogProvider : IGameCatalogProvider
    {
        public Task<IReadOnlyList<CatalogGameDto>> SearchAsync(string query, CancellationToken ct) =>
            Task.FromException<IReadOnlyList<CatalogGameDto>>(new HttpRequestException("IGDB unreachable"));

        public Task<IReadOnlyList<GenreDiscoverySectionDto>> DiscoverByGenreAsync(CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<GenreDiscoverySectionDto>>([]);

        public Task<IReadOnlyList<CatalogGameDto>> GetByIdsAsync(IEnumerable<int> igdbIds, CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<CatalogGameDto>>([]);
    }

    private sealed class FakeCatalogLookupProvider(IReadOnlyList<CatalogGameDto> games) : IGameCatalogProvider
    {
        public Task<IReadOnlyList<CatalogGameDto>> SearchAsync(string query, CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<CatalogGameDto>>([]);

        public Task<IReadOnlyList<GenreDiscoverySectionDto>> DiscoverByGenreAsync(CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<GenreDiscoverySectionDto>>([]);

        public Task<IReadOnlyList<CatalogGameDto>> GetByIdsAsync(IEnumerable<int> igdbIds, CancellationToken ct)
        {
            var ids = igdbIds.ToHashSet();
            IReadOnlyList<CatalogGameDto> matches = games.Where(g => ids.Contains(g.IgdbId)).ToList();
            return Task.FromResult(matches);
        }
    }
}
