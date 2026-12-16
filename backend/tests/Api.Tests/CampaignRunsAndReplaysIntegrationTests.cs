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
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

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
                ug => ug.UserId == DatabaseSeeder.DefaultPlayerId && ug.GameId == created.GameId);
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
        var client = CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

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
