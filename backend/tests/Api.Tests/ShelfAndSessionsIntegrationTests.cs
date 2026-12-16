using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using Api.Features.Games;
using Api.Features.Sessions;
using Api.Features.Shelf;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public class ShelfAndSessionsIntegrationTests
{
    private const string TestJwtSecret = "spearow-super-secret-jwt-signing-key-at-least-32-bytes!";
    private SqliteConnection _connection = null!;
    private WebApplicationFactory<Program> _factory = null!;

    [SetUp]
    public void SetUp()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();

        _factory = new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder =>
            {
                builder.UseEnvironment("Testing");
                builder.UseSetting("Jwt:Secret", TestJwtSecret);
                builder.UseSetting("Jwt:Issuer", "spearow-test");
                builder.UseSetting("Jwt:Audience", "spearow-api");

                builder.ConfigureServices(services =>
                {
                    var descriptor = services.SingleOrDefault(
                        d => d.ServiceType == typeof(DbContextOptions<AppDbContext>));
                    if (descriptor is not null) services.Remove(descriptor);

                    services.AddDbContext<AppDbContext>(opt => opt.UseSqlite(_connection));
                });
            });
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
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(185258, "Alan Wake 2", "alan-wake-2", null, 2023));

        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var created = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();
        Assert.That(created, Is.Not.Null);
        Assert.That(created!.Status, Is.EqualTo(GameStatus.WantToPlay));
        Assert.That(created.IgdbId, Is.EqualTo(185258));

        var duplicateResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(185258, "Alan Wake 2", "alan-wake-2", null, 2023));
        Assert.That(duplicateResp.StatusCode, Is.EqualTo(HttpStatusCode.Conflict));

        var shelf = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        Assert.That(shelf, Is.Not.Null);
        Assert.That(shelf!.Items.Any(s => s.GameId == created.GameId && s.Status == GameStatus.WantToPlay), Is.True);
    }

    [Test]
    public async Task DiscoverGames_ReturnsPopularSectionsByGenre_WithMetadata()
    {
        var client = _factory.CreateClient();

        var resp = await client.GetAsync("/api/games/discover");
        Assert.That(resp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var payload = await resp.Content.ReadFromJsonAsync<DiscoverGames.Response>();
        Assert.That(payload, Is.Not.Null);
        Assert.That(payload!.Sections.Count, Is.GreaterThanOrEqualTo(3));
        Assert.That(payload.Sections.Any(s => s.Slug == "rpg"), Is.True);

        var firstGame = payload.Sections[0].Games[0];
        Assert.That(firstGame.Genres, Is.Not.Empty);
        Assert.That(firstGame.Platforms, Is.Not.Empty);
        Assert.That(firstGame.TimeToBeatNormallyMinutes, Is.GreaterThan(0));
    }

    [Test]
    public async Task PostShelf_PersistsRichGameMetadataAndSelectedPlatform()
    {
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(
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
                Themes: ["Terror", "Mistério"]));

        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var shelf = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        var item = shelf!.Items.Single(s => s.IgdbId == 185258);
        Assert.That(item.Platform, Is.EqualTo("PS5"));
        Assert.That(item.Genres, Is.EquivalentTo(new[] { "Aventura", "Shooter" }));
        Assert.That(item.OfficialPlatforms, Is.EquivalentTo(new[] { "PC", "PS5" }));
        Assert.That(item.Themes, Is.EquivalentTo(new[] { "Terror", "Mistério" }));
        Assert.That(item.GameModes ?? [], Does.Not.Contain("Single-player"));
        Assert.That(item.TimeToBeatNormallyMinutes, Is.EqualTo(1500));
        Assert.That(item.Developer, Is.EqualTo("Remedy Entertainment"));
    }

    [Test]
    public async Task PostSessions_PromotesWantToPlayToPlaying_AndUpdatesLastCheckpointNote()
    {
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(215206, "Silent Hill 2", "silent-hill-2", null, 2024));

        var sessionResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new LogSession.Request(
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
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(7599, "Life is Strange", "life-is-strange", null, 2015));
        var added = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();

        var patchResp = await client.PatchAsJsonAsync(
            $"/api/shelf/{added!.GameId}/status",
            new UpdateShelfStatus.Request(GameStatus.Completed));
        Assert.That(patchResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var sessionResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new LogSession.Request(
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
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var shortDurationResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new LogSession.Request(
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
            new LogSession.Request(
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
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(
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
            new AddGameToShelf.Request(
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
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(119133, "Elden Ring", "elden-ring", null, 2022, Platform: "PC"));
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
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(119133, "Elden Ring", "elden-ring", null, 2022, Platform: "PC", Status: GameStatus.Playing));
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
            new LogSession.Request(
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
    }

    [Test]
    public async Task GetGameSessions_ReturnsSessionsInChronologicalOrder_AndBlocksIdor()
    {
        var clientA = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        var clientB = CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");

        var addResp = await clientA.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(119133, "Elden Ring", "elden-ring", null, 2022, Platform: "PC"));
        var added = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();

        var day1 = new DateTimeOffset(2026, 12, 1, 20, 0, 0, TimeSpan.Zero);
        var day2 = new DateTimeOffset(2026, 12, 2, 20, 0, 0, TimeSpan.Zero);
        var day3 = new DateTimeOffset(2026, 12, 3, 20, 0, 0, TimeSpan.Zero);

        // Registra fora de ordem cronológica: Dia 2, Dia 1, Dia 3
        await clientA.PostAsJsonAsync("/api/sessions", new LogSession.Request(
            119133, "Elden Ring", "elden-ring", null, 2022, 90, day2, "Dia 2: Derrotei Margit"));
        await clientA.PostAsJsonAsync("/api/sessions", new LogSession.Request(
            119133, "Elden Ring", "elden-ring", null, 2022, 60, day1, "Dia 1: Comecei, tutorial bem lento"));
        await clientA.PostAsJsonAsync("/api/sessions", new LogSession.Request(
            119133, "Elden Ring", "elden-ring", null, 2022, 120, day3, "Dia 3: Zerei no hard, final absurdo"));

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
        var clientA = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        var clientB = CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");

        var addResp = await clientA.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(14593, "Hollow Knight", "hollow-knight", null, 2017));
        var added = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();

        var s1Resp = await clientA.PostAsJsonAsync("/api/sessions", new LogSession.Request(
            14593, "Hollow Knight", "hollow-knight", null, 2017, 60,
            new DateTimeOffset(2026, 12, 1, 18, 0, 0, TimeSpan.Zero), "Slot 1"));
        var s1 = await s1Resp.Content.ReadFromJsonAsync<LogSession.Response>();

        var s2Resp = await clientA.PostAsJsonAsync("/api/sessions", new LogSession.Request(
            14593, "Hollow Knight", "hollow-knight", null, 2017, 90,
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
        var clientA = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        var clientB = CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");

        var addResp = await clientA.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(250616, "Clair Obscur: Expedition 33", "expedition-33", null, 2025));
        var added = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();

        var s1Resp = await clientA.PostAsJsonAsync("/api/sessions", new LogSession.Request(
            250616, "Clair Obscur: Expedition 33", "expedition-33", null, 2025, 60,
            new DateTimeOffset(2026, 12, 1, 18, 0, 0, TimeSpan.Zero), "Ato I"));
        var s1 = await s1Resp.Content.ReadFromJsonAsync<LogSession.Response>();

        var s2Resp = await clientA.PostAsJsonAsync("/api/sessions", new LogSession.Request(
            250616, "Clair Obscur: Expedition 33", "expedition-33", null, 2025, 90,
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
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(11169, "Chrono Trigger", "chrono-trigger", null, 1995));
        var added = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();

        var sessionResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new
            {
                shelfEntryId = added!.GameId,
                durationMinutes = 75,
                checkpointNote = "Via modal"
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
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(
                IgdbId: 11169,
                Title: "Chrono Trigger",
                Slug: "chrono-trigger",
                CoverUrl: null,
                ReleaseYear: 1995,
                OfficialPlatforms: ["PC", "SNES", "GBA"],
                PlayedPlatform: "Emulador"));

        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var created = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();
        Assert.That(created, Is.Not.Null);
        Assert.That(created!.PlayedPlatform, Is.EqualTo("Emulador"));
        Assert.That(created.Platforms, Is.EqualTo(new[] { "PC", "Retrô" }));

        var shelf = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        var item = shelf!.Items.Single(s => s.IgdbId == 11169);
        Assert.That(item.PlayedPlatform, Is.EqualTo("Emulador"));
        Assert.That(item.Platforms, Is.EqualTo(new[] { "PC", "Retrô" }));

        var patchResp = await client.PatchAsJsonAsync(
            $"/api/shelf/{created.GameId}/status",
            new UpdateShelfStatus.Request(GameStatus.Playing, PlayedPlatform: "Retrô"));
        Assert.That(patchResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var updated = await patchResp.Content.ReadFromJsonAsync<UpdateShelfStatus.Response>();
        Assert.That(updated!.PlayedPlatform, Is.EqualTo("Retrô"));
    }

    [Test]
    public async Task GetShelf_HydratesMissingGameMetadata_AndReturnsRealLastSessionDate()
    {
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        // Adiciona jogo com metadados mínimos (sem gêneros, temas, estúdio, plataformas, resumo ou tempo médio)
        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(185258, "Alan Wake 2", "alan-wake-2", null, 2023));
        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var playedAt = new DateTimeOffset(2026, 12, 10, 21, 30, 0, TimeSpan.Zero);
        var sessionResp = await client.PostAsJsonAsync(
            "/api/sessions",
            new LogSession.Request(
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
        Assert.That(item.TimeToBeatNormallyMinutes, Is.EqualTo(1500));
        Assert.That(item.Summary, Is.Not.Null.And.Not.Empty);
        Assert.That(item.GameModes ?? [], Is.Empty);
        Assert.That(item.SessionCount, Is.EqualTo(1));
        Assert.That(item.TotalMinutes, Is.EqualTo(90));
        Assert.That(item.LastSessionDate, Is.EqualTo(playedAt));

        // Confirma que a hidratação foi persistida no banco local
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var persisted = await db.Games.AsNoTracking().SingleAsync(g => g.IgdbId == 185258);
        Assert.That(persisted.Developer, Is.EqualTo("Remedy Entertainment"));
        Assert.That(persisted.TimeToBeatNormallyMinutes, Is.EqualTo(1500));
        Assert.That(persisted.Genres, Is.EquivalentTo(new[] { "Aventura", "Shooter" }));
    }

    private HttpClient CreateAuthenticatedClient(Guid userId, string username)
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", CreateJwt(userId, username));
        return client;
    }

    private static string CreateJwt(Guid userId, string username)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(TestJwtSecret));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(
            issuer: "spearow-test",
            audience: "spearow-api",
            claims:
            [
                new Claim(ClaimTypes.NameIdentifier, userId.ToString()),
                new Claim(ClaimTypes.Name, username),
                new Claim("scope", "spearow.api")
            ],
            expires: DateTime.UtcNow.AddMinutes(15),
            signingCredentials: creds);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
