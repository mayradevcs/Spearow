using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Infrastructure.Email;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public class FriendshipAndProfileVisibilityIntegrationTests
{
    private const string TestJwtSecret = "spearow-super-secret-jwt-signing-key-at-least-32-bytes!";
    private SqliteConnection _connection = null!;
    private WebApplicationFactory<Program> _factory = null!;
    private CapturingEmailSender _emailSender = null!;

    [SetUp]
    public void SetUp()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();
        _emailSender = new CapturingEmailSender();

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
                    services.AddSingleton<IEmailSender>(_emailSender);
                });
            });
    }

    [TearDown]
    public void TearDown()
    {
        _factory.Dispose();
        _connection.Dispose();
    }

    private async Task<(HttpClient Client, AuthTokenResponse Auth)> RegisterConfirmAndLoginAsync(
        string email,
        string username,
        string displayName = "Jogador Teste")
    {
        var client = _factory.CreateClient();

        var reg = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest(displayName, username, email, "SenhaForte!2026"));
        Assert.That(reg.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var confirm = await client.PostAsJsonAsync("/api/auth/confirm-email",
            new ConfirmEmailRequest(_emailSender.LastToken!));
        Assert.That(confirm.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        var loginResp = await client.PostAsJsonAsync("/api/auth/login",
            new LoginRequest(email, "SenhaForte!2026"));
        Assert.That(loginResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var auth = (await loginResp.Content.ReadFromJsonAsync<AuthTokenResponse>())!;
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return (client, auth);
    }

    [Test]
    public async Task FriendRequestFlow_BlocksSelfAndDuplicates_AndManagesNotifications()
    {
        var (clientA, authA) = await RegisterConfirmAndLoginAsync("alice_req@spearow.app", "alice_req", "Alice");
        var (clientB, authB) = await RegisterConfirmAndLoginAsync("bob_req@spearow.app", "bob_req", "Bob");
        var (clientC, _) = await RegisterConfirmAndLoginAsync("carol_req@spearow.app", "carol_req", "Carol");

        // Bloqueia auto-amizade
        var selfReq = await clientA.PostAsync($"/api/friends/requests/{authA.PlayerId}", null);
        Assert.That(selfReq.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        // A envia pedido para B -> Pending + notificação
        var createResp = await clientA.PostAsync($"/api/friends/requests/{authB.PlayerId}", null);
        Assert.That(createResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var created = await createResp.Content.ReadFromJsonAsync<FriendRequestDto>();
        Assert.That(created, Is.Not.Null);
        Assert.That(created!.Status, Is.EqualTo("Pending"));

        // Duplicidade A -> B e inversão B -> A bloqueadas
        var dupResp = await clientA.PostAsync($"/api/friends/requests/{authB.PlayerId}", null);
        var invResp = await clientB.PostAsync($"/api/friends/requests/{authA.PlayerId}", null);
        Assert.That(dupResp.StatusCode, Is.EqualTo(HttpStatusCode.Conflict));
        Assert.That(invResp.StatusCode, Is.EqualTo(HttpStatusCode.Conflict));

        // GET /api/friends/requests retorna outgoing para A e incoming para B
        var reqA = await clientA.GetFromJsonAsync<FriendRequestsResponseDto>("/api/friends/requests");
        var reqB = await clientB.GetFromJsonAsync<FriendRequestsResponseDto>("/api/friends/requests");
        Assert.That(reqA!.Outgoing.Count, Is.EqualTo(1));
        Assert.That(reqA.Incoming.Count, Is.EqualTo(0));
        Assert.That(reqB!.Incoming.Count, Is.EqualTo(1));
        Assert.That(reqB.Outgoing.Count, Is.EqualTo(0));

        // Notificação FriendRequestReceived criada para B
        var notifB = await clientB.GetFromJsonAsync<NotificationsResponseDto>("/api/notifications");
        Assert.That(notifB!.UnreadCount, Is.EqualTo(1));
        Assert.That(notifB.Items[0].Type, Is.EqualTo("FriendRequestReceived"));
        Assert.That(notifB.Items[0].CanRespond, Is.True);

        // Somente AddresseeId (B) pode aceitar (A e C recebem 403)
        var acceptByA = await clientA.PostAsync($"/api/friends/requests/{created.Id}/accept", null);
        var acceptByC = await clientC.PostAsync($"/api/friends/requests/{created.Id}/accept", null);
        Assert.That(acceptByA.StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
        Assert.That(acceptByC.StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));

        // B aceita
        var acceptByB = await clientB.PostAsync($"/api/friends/requests/{created.Id}/accept", null);
        Assert.That(acceptByB.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var accepted = await acceptByB.Content.ReadFromJsonAsync<FriendRequestDto>();
        Assert.That(accepted!.Status, Is.EqualTo("Accepted"));
        Assert.That(accepted.RespondedAtUtc, Is.Not.Null);

        // Notificação pendente de B marcada como lida; A recebe FriendRequestAccepted
        var notifBAfter = await clientB.GetFromJsonAsync<NotificationsResponseDto>("/api/notifications");
        Assert.That(notifBAfter!.UnreadCount, Is.EqualTo(0));
        Assert.That(notifBAfter.Items[0].IsRead, Is.True);
        Assert.That(notifBAfter.Items[0].CanRespond, Is.False);

        var notifA = await clientA.GetFromJsonAsync<NotificationsResponseDto>("/api/notifications");
        Assert.That(notifA!.UnreadCount, Is.EqualTo(1));
        Assert.That(notifA.Items[0].Type, Is.EqualTo("FriendRequestAccepted"));

        // PATCH read e read-all
        var readAllResp = await clientA.PatchAsync("/api/notifications/read-all", null);
        Assert.That(readAllResp.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        var notifAAfter = await clientA.GetFromJsonAsync<NotificationsResponseDto>("/api/notifications");
        Assert.That(notifAAfter!.UnreadCount, Is.EqualTo(0));
    }

    [Test]
    public async Task FriendRequestCancelAndDecline_RemovesFriendshipAndNotification()
    {
        var (clientA, _) = await RegisterConfirmAndLoginAsync("alice2@spearow.app", "alice2", "Alice 2");
        var (clientB, authB) = await RegisterConfirmAndLoginAsync("bob2@spearow.app", "bob2", "Bob 2");
        var (clientC, _) = await RegisterConfirmAndLoginAsync("carol2@spearow.app", "carol2", "Carol 2");

        var createResp = await clientA.PostAsync($"/api/friends/requests/{authB.PlayerId}", null);
        var created = await createResp.Content.ReadFromJsonAsync<FriendRequestDto>();

        // Terceiro não pode cancelar/recusar
        var deleteByC = await clientC.DeleteAsync($"/api/friends/requests/{created!.Id}");
        Assert.That(deleteByC.StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));

        // B recusa -> apaga pedido e notificação
        var declineByB = await clientB.DeleteAsync($"/api/friends/requests/{created.Id}");
        Assert.That(declineByB.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        var notifB = await clientB.GetFromJsonAsync<NotificationsResponseDto>("/api/notifications");
        Assert.That(notifB!.UnreadCount, Is.EqualTo(0));
        Assert.That(notifB.Items, Is.Empty);

        // A envia novamente e depois cancela
        var createResp2 = await clientA.PostAsync($"/api/friends/requests/{authB.PlayerId}", null);
        var created2 = await createResp2.Content.ReadFromJsonAsync<FriendRequestDto>();

        var cancelByA = await clientA.DeleteAsync($"/api/friends/requests/{created2!.Id}");
        Assert.That(cancelByA.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        var notifBAfterCancel = await clientB.GetFromJsonAsync<NotificationsResponseDto>("/api/notifications");
        Assert.That(notifBAfterCancel!.UnreadCount, Is.EqualTo(0));
        Assert.That(notifBAfterCancel.Items, Is.Empty);
    }

    [Test]
    public async Task ProfileTimelineAndShelf_Return403ForNonFriendsAndPending_And200ForOwnerAndAcceptedFriends()
    {
        var (ownerClient, ownerAuth) = await RegisterConfirmAndLoginAsync("owner@spearow.app", "owner", "Dono");
        var (viewerClient, _) = await RegisterConfirmAndLoginAsync("viewer@spearow.app", "viewer", "Visitante");
        var anonClient = _factory.CreateClient();

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var game = Game.Create(99801, "Elden Ring", "elden-ring", null, 2022);
            db.Games.Add(game);
            var now = DateTimeOffset.UtcNow;
            var ug = UserGame.Create(ownerAuth.PlayerId, game.Id, now, GameStatus.Playing, "PC");
            ug.OnSessionRecorded("Explorando Caelid", now);
            db.UserGames.Add(ug);
            db.GameSessions.Add(GameSession.Create(ownerAuth.PlayerId, game.Id, 75, now, "Explorando Caelid", ug.GetActiveRun()?.Id));
            await db.SaveChangesAsync();
        }

        // Perfil público retorna dados básicos, mas sem TimelineByYear e com canViewFullProfile=false
        var publicViewer = await viewerClient.GetFromJsonAsync<PublicProfileDto>("/api/profiles/owner");
        Assert.That(publicViewer, Is.Not.Null);
        Assert.That(publicViewer!.CanViewFullProfile, Is.False);
        Assert.That(publicViewer.FriendshipStatus, Is.EqualTo("None"));
        Assert.That(publicViewer.TimelineByYear, Is.Null);
        Assert.That(publicViewer.PlayingNow?.Title, Is.EqualTo("Elden Ring"));

        // Anônimo e não-amigo recebem 403 nos endpoints protegidos
        Assert.That((await anonClient.GetAsync("/api/profiles/owner/sessions")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
        Assert.That((await anonClient.GetAsync("/api/profiles/owner/shelf")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
        Assert.That((await anonClient.GetAsync("/api/profiles/owner/friends")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
        Assert.That((await viewerClient.GetAsync("/api/profiles/owner/sessions")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
        Assert.That((await viewerClient.GetAsync("/api/profiles/owner/shelf")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
        Assert.That((await viewerClient.GetAsync("/api/profiles/owner/friends")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));

        // Dono recebe 200 nos próprios endpoints
        Assert.That((await ownerClient.GetAsync("/api/profiles/owner/sessions")).StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That((await ownerClient.GetAsync("/api/profiles/owner/shelf")).StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That((await ownerClient.GetAsync("/api/profiles/owner/friends")).StatusCode, Is.EqualTo(HttpStatusCode.OK));

        // Viewer envia pedido (Pending) -> continua recebendo 403!
        var reqResp = await viewerClient.PostAsync($"/api/friends/requests/{ownerAuth.PlayerId}", null);
        var createdReq = await reqResp.Content.ReadFromJsonAsync<FriendRequestDto>();

        var pendingProfile = await viewerClient.GetFromJsonAsync<PublicProfileDto>("/api/profiles/owner");
        Assert.That(pendingProfile!.FriendshipStatus, Is.EqualTo("OutgoingPending"));
        Assert.That(pendingProfile.CanViewFullProfile, Is.False);
        Assert.That((await viewerClient.GetAsync("/api/profiles/owner/sessions")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
        Assert.That((await viewerClient.GetAsync("/api/profiles/owner/shelf")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
        Assert.That((await viewerClient.GetAsync("/api/profiles/owner/friends")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));

        // Dono aceita pedido -> viewer passa a receber 200 com dados completos
        var acceptResp = await ownerClient.PostAsync($"/api/friends/requests/{createdReq!.Id}/accept", null);
        Assert.That(acceptResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var friendProfile = await viewerClient.GetFromJsonAsync<PublicProfileDto>("/api/profiles/owner");
        Assert.That(friendProfile!.FriendshipStatus, Is.EqualTo("Accepted"));
        Assert.That(friendProfile.CanViewFullProfile, Is.True);
        Assert.That(friendProfile.FriendsCount, Is.EqualTo(1));

        var sessionsResp = await viewerClient.GetAsync("/api/profiles/owner/sessions");
        var shelfResp = await viewerClient.GetAsync("/api/profiles/owner/shelf");
        var friendsResp = await viewerClient.GetAsync("/api/profiles/owner/friends");
        Assert.That(sessionsResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That(shelfResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That(friendsResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var sessionsPayload = await sessionsResp.Content.ReadFromJsonAsync<ProfileSessionsResponseDto>();
        Assert.That(sessionsPayload!.TotalSessions, Is.EqualTo(1));
        Assert.That(sessionsPayload.Sessions[0].GameTitle, Is.EqualTo("Elden Ring"));

        var friendsPayload = await friendsResp.Content.ReadFromJsonAsync<PublicProfileFriendsResponseDto>();
        Assert.That(friendsPayload!.TotalFriends, Is.EqualTo(1));
        Assert.That(friendsPayload.Friends[0].Username, Is.EqualTo("viewer"));

        // Após desfazer amizade, volta a receber 403
        var unfriendResp = await viewerClient.DeleteAsync($"/api/friends/{ownerAuth.PlayerId}");
        Assert.That(unfriendResp.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        Assert.That((await viewerClient.GetAsync("/api/profiles/owner/sessions")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
        Assert.That((await viewerClient.GetAsync("/api/profiles/owner/shelf")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
        Assert.That((await viewerClient.GetAsync("/api/profiles/owner/friends")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
    }

    [Test]
    public async Task PublicProfile_ReturnsTargetUserFavoritesArchetypeTelemetryAndFriendsCount_WithoutLeakingPrivateData()
    {
        var (_, targetAuth) = await RegisterConfirmAndLoginAsync("target_pub@spearow.app", "target_pub", "Alvo");
        var (viewerClient, viewerAuth) = await RegisterConfirmAndLoginAsync("viewer_pub@spearow.app", "viewer_pub", "Visitante");

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var now = DateTimeOffset.UtcNow;

            var friend1 = Domain.Entities.User.Create("Amigo Um", "friend1_pub", "friend1_pub@spearow.app", now);
            friend1.ConfirmEmail();
            var friend2 = Domain.Entities.User.Create("Amigo Dois", "friend2_pub", "friend2_pub@spearow.app", now);
            friend2.ConfirmEmail();
            var pendingUser = Domain.Entities.User.Create("Pendente", "pending_pub", "pending_pub@spearow.app", now);
            pendingUser.ConfirmEmail();
            db.Users.AddRange(friend1, friend2, pendingUser);

            var f1 = Friendship.CreatePending(friend1.Id, targetAuth.PlayerId, now);
            f1.Accept(targetAuth.PlayerId, now);
            var f2 = Friendship.CreatePending(friend2.Id, targetAuth.PlayerId, now);
            f2.Accept(targetAuth.PlayerId, now);
            var fPending = Friendship.CreatePending(pendingUser.Id, targetAuth.PlayerId, now);
            db.Friendships.AddRange(f1, f2, fPending);

            // Jogos do target (8 zerados para calibrar arquétipo, 1 jogando, 1 quero jogar, 1 pausado, >4 gêneros e >4 plataformas)
            var g1 = Game.Create(90101, "Resident Evil 4", "re4", null, 2005, genres: ["Survival Horror"], officialPlatforms: ["PS2", "PC"], franchiseSlug: "resident-evil", franchiseName: "Resident Evil");
            var g2 = Game.Create(90102, "Resident Evil 2", "re2", null, 2019, genres: ["Survival Horror"], officialPlatforms: ["PC"], franchiseSlug: "resident-evil", franchiseName: "Resident Evil");
            var g3 = Game.Create(90103, "Elden Ring", "elden-ring-pub", null, 2022, genres: ["Action RPG"], officialPlatforms: ["PS5", "PC"]);
            var g4 = Game.Create(90104, "Hollow Knight", "hollow-knight-pub", null, 2017, genres: ["Metroidvania"], officialPlatforms: ["Switch"]);
            var g5 = Game.Create(90105, "Celeste", "celeste-pub", null, 2018, genres: ["Plataforma"], officialPlatforms: ["Xbox Series"]);
            var g6 = Game.Create(90106, "Hades", "hades-pub", null, 2020, genres: ["Roguelike"], officialPlatforms: ["PC"]);
            var g7 = Game.Create(90107, "Silent Hill 2", "sh2-pub", null, 2001, genres: ["Survival Horror"], officialPlatforms: ["PS2"]);
            var g8 = Game.Create(90108, "Chrono Trigger", "ct-pub", null, 1995, genres: ["RPG"], officialPlatforms: ["SNES"]);
            var gPlaying = Game.Create(90109, "Baldur's Gate 3", "bg3-pub", null, 2023, genres: ["RPG"], officialPlatforms: ["PC"]);
            var gWant = Game.Create(90110, "Silksong", "silksong-pub", null, 2025, genres: ["Metroidvania"], officialPlatforms: ["Switch"]);
            var gPaused = Game.Create(90111, "Sekiro", "sekiro-pub", null, 2019, genres: ["Action RPG"], officialPlatforms: ["PS4"]);
            var gViewer = Game.Create(90112, "Jogo Exclusivo Do Viewer", "viewer-only", null, 2024, genres: ["Corrida"], officialPlatforms: ["Xbox One"]);

            db.Games.AddRange(g1, g2, g3, g4, g5, g6, g7, g8, gPlaying, gWant, gPaused, gViewer);

            var targetUser = await db.Users.FirstAsync(u => u.Id == targetAuth.PlayerId);
            targetUser.UpdateShowcase(g3.Id, "resident-evil", "Resident Evil", g1.Id, now);

            var viewerUser = await db.Users.FirstAsync(u => u.Id == viewerAuth.PlayerId);
            viewerUser.UpdateShowcase(gViewer.Id, "forza", "Forza", gViewer.Id, now);

            var ug1 = UserGame.Create(targetAuth.PlayerId, g1.Id, now, GameStatus.Completed, "PS2", 2010, 2005, completionTier: CompletionTier.MainStory);
            ug1.AddRun("PC", GameStatus.Completed, CompletionTier.Platinum, 2023, now, 2005);
            var ug2 = UserGame.Create(targetAuth.PlayerId, g2.Id, now, GameStatus.Completed, "PC", 2020, 2019);
            var ug3 = UserGame.Create(targetAuth.PlayerId, g3.Id, now, GameStatus.Completed, "PS5", 2022, 2022);
            var ug4 = UserGame.Create(targetAuth.PlayerId, g4.Id, now, GameStatus.Completed, "Switch", 2021, 2017);
            var ug5 = UserGame.Create(targetAuth.PlayerId, g5.Id, now, GameStatus.Completed, "Xbox Series", 2021, 2018);
            var ug6 = UserGame.Create(targetAuth.PlayerId, g6.Id, now, GameStatus.Completed, "PC", 2022, 2020);
            var ug7 = UserGame.Create(targetAuth.PlayerId, g7.Id, now, GameStatus.Completed, "PS2", 2012, 2001);
            var ug8 = UserGame.Create(targetAuth.PlayerId, g8.Id, now, GameStatus.Completed, "SNES", 2015, 1995);
            var ugPlaying = UserGame.Create(targetAuth.PlayerId, gPlaying.Id, now, GameStatus.Playing, "PC");
            var ugWant = UserGame.CreateInWantToPlay(targetAuth.PlayerId, gWant.Id, now, "Switch");
            var ugPaused = UserGame.Create(targetAuth.PlayerId, gPaused.Id, now, GameStatus.Paused, "PS4");

            var ugViewer = UserGame.Create(viewerAuth.PlayerId, gViewer.Id, now, GameStatus.Playing, "Xbox One");

            db.UserGames.AddRange(ug1, ug2, ug3, ug4, ug5, ug6, ug7, ug8, ugPlaying, ugWant, ugPaused, ugViewer);
            db.GameSessions.Add(GameSession.Create(targetAuth.PlayerId, gPlaying.Id, 90, now, "Ato I", ugPlaying.GetActiveRun()?.Id));
            db.GameSessions.Add(GameSession.Create(viewerAuth.PlayerId, gViewer.Id, 120, now, "Sessão do viewer", ugViewer.GetActiveRun()?.Id));
            await db.SaveChangesAsync();
        }

        var response = await viewerClient.GetAsync("/api/profiles/target_pub");
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var rawJson = await response.Content.ReadAsStringAsync();
        var dto = JsonSerializer.Deserialize<PublicProfileDto>(rawJson, JsonSerializerOptions.Web)!;

        // Favoritos e Arquétipo do usuário alvo (nunca do viewer)
        Assert.That(dto.Favorites, Is.Not.Null);
        Assert.That(dto.Favorites!.FavoriteGame?.Title, Is.EqualTo("Elden Ring"));
        Assert.That(dto.Favorites.FavoriteFranchise?.Name, Is.EqualTo("Resident Evil"));
        Assert.That(dto.Favorites.GuiltyPleasure?.Title, Is.EqualTo("Resident Evil 4"));

        Assert.That(dto.Archetypes, Is.Not.Null);
        Assert.That(dto.Archetypes!.IsCalibrating, Is.False);
        Assert.That(dto.Archetypes.CompletedRunsCount, Is.EqualTo(9));
        Assert.That(dto.Archetypes.Primary, Is.Not.Null);

        // FriendsCount conta apenas Accepted
        Assert.That(dto.FriendsCount, Is.EqualTo(2));

        // TelemetrySummary do alvo
        Assert.That(dto.TelemetrySummary, Is.Not.Null);
        Assert.That(dto.TelemetrySummary!.PlayingCount, Is.EqualTo(1));
        Assert.That(dto.TelemetrySummary.PlayedThisWeekCount, Is.EqualTo(1));
        Assert.That(dto.TelemetrySummary.WantToPlayCount, Is.EqualTo(1));
        Assert.That(dto.TelemetrySummary.CompletedCount, Is.EqualTo(8));
        Assert.That(dto.TelemetrySummary.ReplayedCount, Is.EqualTo(1));
        Assert.That(dto.TelemetrySummary.AbandonedOrPausedCount, Is.EqualTo(1));
        Assert.That(dto.TelemetrySummary.FavoriteGenre?.Name, Is.EqualTo("Survival Horror"));
        Assert.That(dto.TelemetrySummary.MostReplayedFranchise?.Name, Is.EqualTo("Resident Evil"));
        Assert.That(dto.TelemetrySummary.MostReplayedFranchise?.CampaignsCount, Is.EqualTo(2));
        Assert.That(dto.TelemetrySummary.PlatformsCount, Is.EqualTo(6));
        Assert.That(dto.TelemetrySummary.Genres.Count, Is.EqualTo(4));
        Assert.That(dto.TelemetrySummary.Platforms.Count, Is.EqualTo(4));

        // Privacidade: não vaza dados do viewer, nem heatmap/wantToPlay/estante/sessões/amigos
        Assert.That(dto.TimelineByYear, Is.Null);
        Assert.That(rawJson, Does.Not.Contain("Jogo Exclusivo Do Viewer"));
        Assert.That(rawJson, Does.Not.Contain("Silksong"));
        Assert.That(rawJson, Does.Not.Contain("friend1_pub"));
        Assert.That(rawJson, Does.Not.Contain("activityHeatmap"));
        Assert.That(rawJson, Does.Not.Contain("dailyActivity"));
    }

    private sealed class CapturingEmailSender : IEmailSender
    {
        public string? LastToken { get; private set; }

        public List<(string To, string Text)> Sent { get; } = [];

        public Task SendAsync(string toEmail, string subject, string text, CancellationToken ct = default)
        {
            Sent.Add((toEmail, text));
            return Task.CompletedTask;
        }

        public Task SendEmailConfirmationAsync(string toEmail, string rawToken, CancellationToken ct = default)
        {
            LastToken = rawToken;
            return Task.CompletedTask;
        }
    }
}
