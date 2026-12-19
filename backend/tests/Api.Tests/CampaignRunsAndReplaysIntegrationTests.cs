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
public class CampaignRunsAndReplaysIntegrationTests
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
    public async Task GodOfWar_Ps2AndPcReplay_PreservesSingleUserGameAndBothRunsAcrossEndpoints()
    {
        var client = CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");

        // 1. Cadastrar God of War (2005) zerado no PS2 em 2011 (CompletionTier None -> assume MainStory)
        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(
                IgdbId: 551,
                Title: "God of War",
                Slug: "god-of-war",
                CoverUrl: null,
                ReleaseYear: 2005,
                Platform: "PS2",
                Status: GameStatus.Completed,
                CompletedYear: 2011,
                CompletionTier: CompletionTier.None));

        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var created = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();
        Assert.That(created, Is.Not.Null);
        Assert.That(created!.Platform, Is.EqualTo("PS2"));
        Assert.That(created.CompletionTier, Is.EqualTo(CompletionTier.MainStory));
        Assert.That(created.ReplayCount, Is.EqualTo(0));
        Assert.That(created.Runs, Is.Not.Null.And.Count.EqualTo(1));
        Assert.That(created.Runs![0].IsReplay, Is.False);
        Assert.That(created.Runs[0].CompletedYear, Is.EqualTo(2011));
        Assert.That(created.RegisteredPlatforms, Is.EqualTo(new[] { "PS2" }));

        // 2. Registrar Replay histórico no PC zerado em 2021 com Platinum
        var replayResp = await client.PostAsJsonAsync(
            $"/api/shelf/{created.Id}/replays",
            new RegisterReplay.Request(
                Platform: "PC",
                Status: GameStatus.Completed,
                CompletionTier: CompletionTier.Platinum,
                CompletedYear: 2021));

        Assert.That(replayResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var replay = await replayResp.Content.ReadFromJsonAsync<RegisterReplay.Response>();
        Assert.That(replay, Is.Not.Null);
        Assert.That(replay!.UserGameId, Is.EqualTo(created.Id));
        Assert.That(replay.Platform, Is.EqualTo("PC"));
        Assert.That(replay.CompletionTier, Is.EqualTo(CompletionTier.Platinum));
        Assert.That(replay.CompletedYear, Is.EqualTo(2021));
        Assert.That(replay.ReplayCount, Is.EqualTo(1));
        Assert.That(replay.Run.IsReplay, Is.True);
        Assert.That(replay.Runs.Count, Is.EqualTo(2));
        Assert.That(replay.RegisteredPlatforms, Is.EqualTo(new[] { "PS2", "PC" }));

        // 3. Apenas 1 UserGame no banco, com 2 CampaignRuns preservadas
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var userGamesCount = await db.UserGames.CountAsync(
                ug => ug.UserId == DatabaseSeeder.SecondaryPlayerId && ug.GameId == created.GameId);
            var runsCount = await db.CampaignRuns.CountAsync(r => r.UserGameId == created.Id);
            Assert.That(userGamesCount, Is.EqualTo(1));
            Assert.That(runsCount, Is.EqualTo(2));
        }

        // 4. GetMyShelf retorna runs ordenadas, registeredPlatforms e progression
        var shelf = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        var gowShelf = shelf!.Items.Single(s => s.GameId == created.GameId);
        Assert.That(gowShelf.UserGameId, Is.EqualTo(created.Id));
        Assert.That(gowShelf.ReplayCount, Is.EqualTo(1));
        Assert.That(gowShelf.RegisteredPlatforms, Is.EqualTo(new[] { "PS2", "PC" }));
        Assert.That(gowShelf.Runs!.Select(r => (r.Platform, r.CompletedYear, r.CompletionTier, r.IsReplay)).ToList(),
            Is.EqualTo(new[]
            {
                ("PS2", (int?)2011, CompletionTier.MainStory, false),
                ("PC", (int?)2021, CompletionTier.Platinum, true)
            }));
        Assert.That(shelf.Progression.TotalCompletedRuns, Is.EqualTo(2));
        Assert.That(shelf.Progression.TotalUniqueCompletedGames, Is.EqualTo(1));
        Assert.That(shelf.Progression.TotalReplays, Is.EqualTo(1));
        Assert.That(shelf.Progression.DistinctPlatforms, Is.EqualTo(2));
        Assert.That(shelf.Progression.TotalPlatinums, Is.EqualTo(1));
        Assert.That(shelf.Progression.TotalXp, Is.GreaterThan(0));
        Assert.That(shelf.Progression.RankTitle, Is.EqualTo("Noob"));

        // 5. GetGameDetails retorna runs e registeredPlatforms
        var details = await client.GetFromJsonAsync<GetGameDetails.Response>($"/api/games/{created.GameId}");
        Assert.That(details, Is.Not.Null);
        Assert.That(details!.RegisteredPlatforms, Is.EqualTo(new[] { "PS2", "PC" }));
        Assert.That(details.Runs!.Count, Is.EqualTo(2));

        // 6. SearchGames (autenticado) retorna runs e registeredPlatforms do jogo local
        var search = await client.GetFromJsonAsync<SearchGames.Response>("/api/games/search?q=God%20of%20War");
        var searchItem = search!.Items.Single(i => i.IgdbId == 551);
        Assert.That(searchItem.UserGameId, Is.EqualTo(created.Id));
        Assert.That(searchItem.RegisteredPlatforms, Is.EqualTo(new[] { "PS2", "PC" }));
        Assert.That(searchItem.Runs!.Count, Is.EqualTo(2));
    }

    [Test]
    public async Task DuplicatePlatform_ViaPostShelfOrReplay_Returns409Conflict()
    {
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(
                IgdbId: 551,
                Title: "God of War",
                Slug: "god-of-war",
                CoverUrl: null,
                ReleaseYear: 2005,
                Platform: "PS2",
                Status: GameStatus.Completed,
                CompletedYear: 2011));
        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var created = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();

        // Tentar cadastrar novamente via POST /api/shelf no PS2 (ou ps2) -> 409 Conflict
        var dupShelfResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(551, "God of War", "god-of-war", null, 2005, Platform: "ps2"));
        Assert.That(dupShelfResp.StatusCode, Is.EqualTo(HttpStatusCode.Conflict));

        // Tentar replay no PS2 -> 409 Conflict
        var dupReplayResp = await client.PostAsJsonAsync(
            $"/api/shelf/{created!.Id}/replays",
            new RegisterReplay.Request("PS2", GameStatus.Playing));
        Assert.That(dupReplayResp.StatusCode, Is.EqualTo(HttpStatusCode.Conflict));

        // Cadastrar replay no Emulador via POST /api/shelf funciona; segunda vez no Emulador -> 409 Conflict
        var emuFirstResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(551, "God of War", "god-of-war", null, 2005, Platform: "Emulador", Status: GameStatus.Playing));
        Assert.That(emuFirstResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var emuSecondResp = await client.PostAsJsonAsync(
            $"/api/shelf/{created.Id}/replays",
            new RegisterReplay.Request("emulador", GameStatus.Completed, CompletionTier.MainStory, 2024));
        Assert.That(emuSecondResp.StatusCode, Is.EqualTo(HttpStatusCode.Conflict));
    }

    [Test]
    public async Task PatchRun_EditsTargetRunWithoutAffectingOtherRuns_AndBlocksIdor()
    {
        var clientA = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        var clientB = CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");

        var addResp = await clientA.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(
                551, "God of War", "god-of-war", null, 2005,
                Platform: "PS2", Status: GameStatus.Completed, CompletedYear: 2011));
        var created = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();
        var ps2RunId = created!.Runs![0].Id;

        var replayResp = await clientA.PostAsJsonAsync(
            $"/api/shelf/{created.Id}/replays",
            new RegisterReplay.Request("PC", GameStatus.Playing));
        var replay = await replayResp.Content.ReadFromJsonAsync<RegisterReplay.Response>();
        var pcRunId = replay!.Run.Id;

        var patchResp = await clientA.PatchAsJsonAsync(
            $"/api/shelf/{created.Id}/runs/{ps2RunId}",
            new UpdateCampaignRun.Request(
                Status: GameStatus.Completed,
                CompletionTier: CompletionTier.Explorer,
                CompletedYear: 2012));

        Assert.That(patchResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var patched = await patchResp.Content.ReadFromJsonAsync<UpdateCampaignRun.Response>();
        Assert.That(patched!.Run.CompletionTier, Is.EqualTo(CompletionTier.Explorer));
        Assert.That(patched.Run.CompletedYear, Is.EqualTo(2012));

        var pcRunAfter = patched.Runs.Single(r => r.Id == pcRunId);
        Assert.That(pcRunAfter.Status, Is.EqualTo(GameStatus.Playing));
        Assert.That(pcRunAfter.CompletionTier, Is.EqualTo(CompletionTier.None));

        // IDOR bloqueado para outro usuário
        var idorResp = await clientB.PatchAsJsonAsync(
            $"/api/shelf/{created.Id}/runs/{ps2RunId}",
            new UpdateCampaignRun.Request(CompletionTier: CompletionTier.Platinum));
        Assert.That(idorResp.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    [Test]
    public async Task GameSessions_LinkOptionallyToActiveCampaignRun_IsolatingHistory()
    {
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(551, "God of War", "god-of-war", null, 2005, Platform: "PS2", Status: GameStatus.Playing));
        var created = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();
        var ps2RunId = created!.Runs![0].Id;

        var s1Resp = await client.PostAsJsonAsync(
            "/api/sessions",
            new LogSession.Request(
                ShelfEntryId: created.GameId,
                DurationMinutes: 60,
                CheckpointNote: "Templo de Pandora no PS2"));
        var s1 = await s1Resp.Content.ReadFromJsonAsync<LogSession.Response>();
        Assert.That(s1!.CampaignRunId, Is.EqualTo(ps2RunId));

        var replayResp = await client.PostAsJsonAsync(
            $"/api/shelf/{created.Id}/replays",
            new RegisterReplay.Request("PC", GameStatus.Playing));
        var replay = await replayResp.Content.ReadFromJsonAsync<RegisterReplay.Response>();
        var pcRunId = replay!.Run.Id;

        var s2Resp = await client.PostAsJsonAsync(
            "/api/sessions",
            new LogSession.Request(
                ShelfEntryId: created.GameId,
                DurationMinutes: 90,
                CheckpointNote: "Replay no PC 60fps"));
        var s2 = await s2Resp.Content.ReadFromJsonAsync<LogSession.Response>();
        Assert.That(s2!.CampaignRunId, Is.EqualTo(pcRunId));

        var timeline = await client.GetFromJsonAsync<GetGameSessions.Response>($"/api/shelf/{created.GameId}/sessions");
        Assert.That(timeline!.Sessions.Select(s => s.CampaignRunId).ToList(), Is.EqualTo(new Guid?[] { ps2RunId, pcRunId }));
    }

    [Test]
    public async Task GetMyShelf_CompletedRunIn2011_WithActivePlayingReplayOnPc_PreservesProgressionXp()
    {
        var client = CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(
                IgdbId: 551,
                Title: "God of War",
                Slug: "god-of-war",
                CoverUrl: null,
                ReleaseYear: 2005,
                Genres: ["Ação", "Aventura"],
                Platform: "PS2",
                Status: GameStatus.Completed,
                CompletedYear: 2011,
                CompletionTier: CompletionTier.MainStory));

        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var created = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();

        var replayResp = await client.PostAsJsonAsync(
            $"/api/shelf/{created!.Id}/replays",
            new RegisterReplay.Request("PC", GameStatus.Playing));
        Assert.That(replayResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var shelf = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        var item = shelf!.Items.Single(s => s.GameId == created.GameId);
        Assert.That(item.Status, Is.EqualTo(GameStatus.Playing));
        Assert.That(shelf.Progression.TotalCompletedRuns, Is.EqualTo(1));
        Assert.That(shelf.Progression.TotalUniqueCompletedGames, Is.EqualTo(1));
        Assert.That(shelf.Progression.TotalReplays, Is.EqualTo(0));
        Assert.That(shelf.Progression.DistinctPlatforms, Is.EqualTo(1));
        Assert.That(shelf.Progression.DistinctGenres, Is.EqualTo(2));
        Assert.That(shelf.Progression.TotalXp, Is.GreaterThan(0));
    }

    [Test]
    public async Task PatchAndPutRun_RecalculatesXpAndChronologicalMultiplier_AndSupportsClearingYear()
    {
        var client = CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(
                IgdbId: 551,
                Title: "God of War",
                Slug: "god-of-war",
                CoverUrl: null,
                ReleaseYear: 2005,
                Genres: ["Ação"],
                Platform: "PS2",
                Status: GameStatus.Completed,
                CompletedYear: 2011,
                CompletionTier: CompletionTier.MainStory));
        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var created = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();
        var ps2RunId = created!.Runs![0].Id;

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var game = await db.Games.FirstAsync(g => g.Id == created.GameId);
            game.ApplySyncedDurations(600, 900, 1200, "test-seed", DateTimeOffset.UtcNow);
            await db.SaveChangesAsync();
        }

        var replayResp = await client.PostAsJsonAsync(
            $"/api/shelf/{created.Id}/replays",
            new RegisterReplay.Request(
                Platform: "PC",
                Status: GameStatus.Completed,
                CompletionTier: CompletionTier.Platinum,
                CompletedYear: 2021));
        Assert.That(replayResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var replay = await replayResp.Content.ReadFromJsonAsync<RegisterReplay.Response>();
        var pcRunId = replay!.Run.Id;

        // Estado inicial: PS2 (2011, MainStory, 1.0x) = 140 XP + PC (2021, Platinum, 0.5x) = 160 XP => 300 XP
        var initialShelf = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        Assert.That(initialShelf!.Progression.TotalXp, Is.EqualTo(300));

        // 1. Mudar ano da run PC de 2021 para 2009 -> PC vira 1.0x (320 XP) e PS2 vira 0.5x (70 XP) => 390 XP
        var patchPcYearResp = await client.PatchAsJsonAsync(
            $"/api/runs/{pcRunId}",
            new UpdateCampaignRun.Request(CompletedYear: 2009));
        Assert.That(patchPcYearResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var patchedPc = await patchPcYearResp.Content.ReadFromJsonAsync<UpdateCampaignRun.Response>();
        Assert.That(patchedPc!.Run.CompletedYear, Is.EqualTo(2009));
        Assert.That(patchedPc.Progression!.TotalXp, Is.EqualTo(390));

        // 2. Mudar tier da run PS2 (agora 0.5x) para Explorer -> 170 * 1.3 * 0.5 = 110.5 -> 111 XP; Total = 320 + 111 = 431 XP
        var patchPs2TierResp = await client.PatchAsJsonAsync(
            $"/api/runs/{ps2RunId}",
            new UpdateCampaignRun.Request(CompletionTier: CompletionTier.Explorer));
        Assert.That(patchPs2TierResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var patchedPs2 = await patchPs2TierResp.Content.ReadFromJsonAsync<UpdateCampaignRun.Response>();
        Assert.That(patchedPs2!.Run.CompletionTier, Is.EqualTo(CompletionTier.Explorer));
        Assert.That(patchedPs2.Progression!.TotalXp, Is.EqualTo(431));

        // 3. Limpar CompletedYear via PATCH (ClearCompletedYear: true) e via PUT (CompletedYear: null)
        var clearPatchResp = await client.PatchAsJsonAsync(
            $"/api/runs/{ps2RunId}",
            new UpdateCampaignRun.Request(ClearCompletedYear: true));
        Assert.That(clearPatchResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var clearedPatch = await clearPatchResp.Content.ReadFromJsonAsync<UpdateCampaignRun.Response>();
        Assert.That(clearedPatch!.Run.CompletedYear, Is.Null);

        var putNullYearResp = await client.PutAsJsonAsync(
            $"/api/runs/{pcRunId}",
            new UpdateCampaignRun.Request(
                Platform: "PC",
                Status: GameStatus.Completed,
                CompletionTier: CompletionTier.Platinum,
                CompletedYear: null));
        Assert.That(putNullYearResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var putCleared = await putNullYearResp.Content.ReadFromJsonAsync<UpdateCampaignRun.Response>();
        Assert.That(putCleared!.Run.CompletedYear, Is.Null);
    }

    [Test]
    public async Task PatchRun_DuplicatePlatform_Returns409Conflict_AndFreeAliasNormalizes()
    {
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(
                551, "God of War", "god-of-war", null, 2005,
                Platform: "PS2", Status: GameStatus.Completed, CompletedYear: 2011));
        var created = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();

        var replayResp = await client.PostAsJsonAsync(
            $"/api/shelf/{created!.Id}/replays",
            new RegisterReplay.Request("PC", GameStatus.Completed, CompletionTier.Platinum, 2021));
        var replay = await replayResp.Content.ReadFromJsonAsync<RegisterReplay.Response>();
        var pcRunId = replay!.Run.Id;

        var conflictLower = await client.PatchAsJsonAsync(
            $"/api/runs/{pcRunId}",
            new UpdateCampaignRun.Request(Platform: "ps2"));
        Assert.That(conflictLower.StatusCode, Is.EqualTo(HttpStatusCode.Conflict));

        var conflictAlias = await client.PatchAsJsonAsync(
            $"/api/runs/{pcRunId}",
            new UpdateCampaignRun.Request(Platform: "PlayStation 2"));
        Assert.That(conflictAlias.StatusCode, Is.EqualTo(HttpStatusCode.Conflict));

        var okAlias = await client.PatchAsJsonAsync(
            $"/api/runs/{pcRunId}",
            new UpdateCampaignRun.Request(Platform: "PlayStation 5"));
        Assert.That(okAlias.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var updated = await okAlias.Content.ReadFromJsonAsync<UpdateCampaignRun.Response>();
        Assert.That(updated!.Run.Platform, Is.EqualTo("PS5"));
        Assert.That(updated.RegisteredPlatforms, Is.EqualTo(new[] { "PS2", "PS5" }));
    }

    [Test]
    public async Task DeleteRun_AmongMultipleRuns_PreservesUserGame_RemovesLinkedSessions_AndRecalculatesRank()
    {
        var clientA = CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
        var clientB = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        // Criar 4 jogos (1 run cada) + 1 jogo com 2 runs = 5 runs zeradas em 2 gêneros => Casual (Tier 2)
        for (var i = 1; i <= 3; i++)
        {
            var resp = await clientA.PostAsJsonAsync(
                "/api/shelf",
                new AddGameToShelf.Request(
                    IgdbId: 7000 + i,
                    Title: $"Indie Game {i}",
                    Slug: $"indie-game-{i}",
                    CoverUrl: null,
                    ReleaseYear: 2020,
                    Genres: [i % 2 == 0 ? "RPG" : "Ação"],
                    Platform: "PC",
                    Status: GameStatus.Completed,
                    CompletedYear: 2022,
                    CompletionTier: CompletionTier.MainStory));
            Assert.That(resp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        }

        var gowResp = await clientA.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(
                IgdbId: 551,
                Title: "God of War",
                Slug: "god-of-war",
                CoverUrl: null,
                ReleaseYear: 2005,
                Genres: ["Ação"],
                Platform: "PS2",
                Status: GameStatus.Playing));
        var gow = await gowResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();
        var ps2RunId = gow!.Runs![0].Id;

        await clientA.PostAsJsonAsync(
            "/api/sessions",
            new LogSession.Request(
                ShelfEntryId: gow.GameId,
                DurationMinutes: 60,
                CheckpointNote: "Sessão no PS2"));

        await clientA.PatchAsJsonAsync(
            $"/api/runs/{ps2RunId}",
            new UpdateCampaignRun.Request(Status: GameStatus.Completed, CompletionTier: CompletionTier.MainStory, CompletedYear: 2011));

        var replayResp = await clientA.PostAsJsonAsync(
            $"/api/shelf/{gow.Id}/replays",
            new RegisterReplay.Request("PC", GameStatus.Playing));
        var replay = await replayResp.Content.ReadFromJsonAsync<RegisterReplay.Response>();
        var pcRunId = replay!.Run.Id;

        await clientA.PostAsJsonAsync(
            "/api/sessions",
            new LogSession.Request(
                ShelfEntryId: gow.GameId,
                DurationMinutes: 90,
                CheckpointNote: "Sessão no PC"));

        await clientA.PatchAsJsonAsync(
            $"/api/runs/{pcRunId}",
            new UpdateCampaignRun.Request(Status: GameStatus.Completed, CompletionTier: CompletionTier.Platinum, CompletedYear: 2021));

        var shelfBefore = await clientA.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        Assert.That(shelfBefore!.Progression.TotalCompletedRuns, Is.EqualTo(5));
        Assert.That(shelfBefore.Progression.RankTier, Is.EqualTo(2));
        Assert.That(shelfBefore.Progression.RankTitle, Is.EqualTo("Casual"));

        // IDOR bloqueado para outro usuário
        var idorDelete = await clientB.DeleteAsync($"/api/runs/{pcRunId}");
        Assert.That(idorDelete.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));

        // Excluir run PC mantendo UserGame com run PS2
        var deleteResp = await clientA.DeleteAsync($"/api/runs/{pcRunId}");
        Assert.That(deleteResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var deleted = await deleteResp.Content.ReadFromJsonAsync<DeleteCampaignRun.Response>();
        Assert.That(deleted!.UserGameDeleted, Is.False);
        Assert.That(deleted.DeletedSessionsCount, Is.EqualTo(1));
        Assert.That(deleted.Runs.Count, Is.EqualTo(1));
        Assert.That(deleted.Runs[0].Id, Is.EqualTo(ps2RunId));
        Assert.That(deleted.Progression.TotalCompletedRuns, Is.EqualTo(4));
        Assert.That(deleted.Progression.RankTier, Is.EqualTo(1));
        Assert.That(deleted.Progression.RankTitle, Is.EqualTo("Noob"));

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            Assert.That(await db.UserGames.CountAsync(ug => ug.Id == gow.Id), Is.EqualTo(1));
            Assert.That(await db.CampaignRuns.CountAsync(r => r.UserGameId == gow.Id), Is.EqualTo(1));
            Assert.That(await db.GameSessions.CountAsync(s => s.GameId == gow.GameId), Is.EqualTo(1));
        }
    }

    [Test]
    public async Task DeleteRun_LastRemainingRun_RemovesParentUserGameAndSessionsAndRecalculatesXp()
    {
        var client = CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(
                IgdbId: 551,
                Title: "God of War",
                Slug: "god-of-war",
                CoverUrl: null,
                ReleaseYear: 2005,
                Genres: ["Ação"],
                Platform: "PS2",
                Status: GameStatus.Playing));
        var created = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();
        var onlyRunId = created!.Runs![0].Id;

        await client.PostAsJsonAsync(
            "/api/sessions",
            new LogSession.Request(
                ShelfEntryId: created.GameId,
                DurationMinutes: 45,
                CheckpointNote: "Prólogo"));

        await client.PatchAsJsonAsync(
            $"/api/runs/{onlyRunId}",
            new UpdateCampaignRun.Request(Status: GameStatus.Completed, CompletionTier: CompletionTier.MainStory, CompletedYear: 2011));

        var shelfBefore = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        Assert.That(shelfBefore!.Progression.TotalCompletedRuns, Is.EqualTo(1));
        Assert.That(shelfBefore.Progression.TotalXp, Is.GreaterThan(0));

        var deleteResp = await client.DeleteAsync($"/api/runs/{onlyRunId}");
        Assert.That(deleteResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var deleted = await deleteResp.Content.ReadFromJsonAsync<DeleteCampaignRun.Response>();

        Assert.That(deleted!.UserGameDeleted, Is.True);
        Assert.That(deleted.DeletedSessionsCount, Is.EqualTo(1));
        Assert.That(deleted.Runs, Is.Empty);
        Assert.That(deleted.Progression.TotalCompletedRuns, Is.EqualTo(0));
        Assert.That(deleted.Progression.TotalXp, Is.EqualTo(0));

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            Assert.That(await db.UserGames.CountAsync(ug => ug.Id == created.Id), Is.EqualTo(0));
            Assert.That(await db.CampaignRuns.CountAsync(r => r.UserGameId == created.Id), Is.EqualTo(0));
            Assert.That(await db.GameSessions.CountAsync(s => s.UserId == DatabaseSeeder.SecondaryPlayerId && s.GameId == created.GameId), Is.EqualTo(0));
        }

        var shelfAfter = await client.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        Assert.That(shelfAfter!.Items.Any(i => i.GameId == created.GameId), Is.False);
        Assert.That(shelfAfter.Progression.TotalXp, Is.EqualTo(0));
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
