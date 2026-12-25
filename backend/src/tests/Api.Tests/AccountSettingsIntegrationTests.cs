using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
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
public class AccountSettingsIntegrationTests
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

    [Test]
    public async Task ChangePassword_KeepsCurrentSession_AndRevokesTheOthers()
    {
        var client = CreateClient();
        await RegisterConfirmedAsync(client, "senha@spearow.app", "senhauser");
        var other = await LoginAsync(client, "senha@spearow.app", Password);
        var current = await LoginAsync(client, "senha@spearow.app", Password);

        var wrong = await SendAsync(client, HttpMethod.Put, "/api/account/password",
            new ChangePasswordRequest("errada-123", "OutraSenha!2026"), current);
        Assert.That(wrong.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var changed = await SendAsync(client, HttpMethod.Put, "/api/account/password",
            new ChangePasswordRequest(Password, "OutraSenha!2026"), current);
        Assert.That(changed.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        Assert.That((await RefreshAsync(client, other.Cookie)).StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));
        Assert.That((await RefreshAsync(client, current.Cookie)).StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var oldLogin = await client.PostAsJsonAsync("/api/auth/login",
            new LoginRequest("senha@spearow.app", Password));
        Assert.That(oldLogin.StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));
        await LoginAsync(client, "senha@spearow.app", "OutraSenha!2026");
    }

    [Test]
    public async Task ChangeEmail_SendsCodeToNewAddressAndNoticeToOld_AndAppliesOnlyWithTheCode()
    {
        var client = CreateClient();
        await RegisterConfirmedAsync(client, "antigo@spearow.app", "emailuser");
        var session = await LoginAsync(client, "antigo@spearow.app", Password);

        var requested = await SendAsync(client, HttpMethod.Post, "/api/account/email",
            new ChangeEmailRequest("Novo@spearow.app", Password), session);
        Assert.That(requested.StatusCode, Is.EqualTo(HttpStatusCode.Accepted));
        Assert.That(_emailSender.Sent.Select(m => m.To),
            Is.EqualTo(new[] { "novo@spearow.app", "antigo@spearow.app" }));

        var code = LastCode();
        var wrong = await SendAsync(client, HttpMethod.Post, "/api/account/email/confirm",
            new ConfirmEmailChangeRequest(code == "000000" ? "111111" : "000000"), session);
        Assert.That(wrong.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var confirmed = await SendAsync(client, HttpMethod.Post, "/api/account/email/confirm",
            new ConfirmEmailChangeRequest(code), session);
        Assert.That(confirmed.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        await LoginAsync(client, "novo@spearow.app", Password);
    }

    [Test]
    public async Task ChangeEmail_RejectsWrongPasswordAndTakenAddress()
    {
        var client = CreateClient();
        await RegisterConfirmedAsync(client, "ocupado@spearow.app", "ocupado");
        await RegisterConfirmedAsync(client, "eu@spearow.app", "euuser");
        var session = await LoginAsync(client, "eu@spearow.app", Password);

        var wrong = await SendAsync(client, HttpMethod.Post, "/api/account/email",
            new ChangeEmailRequest("livre@spearow.app", "errada-123"), session);
        Assert.That(wrong.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var taken = await SendAsync(client, HttpMethod.Post, "/api/account/email",
            new ChangeEmailRequest("ocupado@spearow.app", Password), session);
        Assert.That(taken.StatusCode, Is.EqualTo(HttpStatusCode.Conflict));
    }

    [Test]
    public async Task ForgotPassword_CodeSetsNewPasswordOnce_AndDropsSessions()
    {
        var client = CreateClient();
        await RegisterConfirmedAsync(client, "esqueci@spearow.app", "esqueci");
        var session = await LoginAsync(client, "esqueci@spearow.app", Password);

        var requested = await client.PostAsJsonAsync("/api/auth/forgot-password",
            new ForgotPasswordRequest("esqueci@spearow.app"));
        Assert.That(requested.StatusCode, Is.EqualTo(HttpStatusCode.Accepted));
        var reset = new ResetPasswordRequest("esqueci@spearow.app", LastCode(), "OutraSenha!2026");

        var first = await client.PostAsJsonAsync("/api/auth/reset-password", reset);
        Assert.That(first.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        var reused = await client.PostAsJsonAsync("/api/auth/reset-password", reset);
        Assert.That(reused.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        Assert.That((await RefreshAsync(client, session.Cookie)).StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));
        await LoginAsync(client, "esqueci@spearow.app", "OutraSenha!2026");
    }

    [Test]
    public async Task ForgotPassword_UnknownEmailGetsSameAnswerAndNoMessage()
    {
        var response = await CreateClient().PostAsJsonAsync("/api/auth/forgot-password",
            new ForgotPasswordRequest("ninguem@spearow.app"));

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Accepted));
        Assert.That(_emailSender.Sent, Is.Empty);
    }

    [Test]
    public async Task DeviceSessions_ListsLoginsAndDisconnectsTheChosenOne()
    {
        var client = CreateClient();
        await RegisterConfirmedAsync(client, "disp@spearow.app", "dispositivos");
        var other = await LoginAsync(client, "disp@spearow.app", Password);
        var current = await LoginAsync(client, "disp@spearow.app", Password);

        var listed = await SendAsync<object?>(client, HttpMethod.Get, "/api/account/sessions", null, current);
        var sessions = await listed.Content.ReadFromJsonAsync<List<DeviceSessionDto>>();
        Assert.That(sessions!.Select(s => s.IsCurrent), Is.EqualTo(new[] { true, false }));

        var revoked = await SendAsync<object?>(
            client, HttpMethod.Delete, $"/api/account/sessions/{sessions![1].Id}", null, current);
        Assert.That(revoked.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        Assert.That((await RefreshAsync(client, other.Cookie)).StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));
        Assert.That((await RefreshAsync(client, current.Cookie)).StatusCode, Is.EqualTo(HttpStatusCode.OK));
    }

    [Test]
    public async Task Privacy_HidesFromDiscover_HidesActivityFromFriends_AndBlocksRequests()
    {
        var client = CreateClient();
        await RegisterConfirmedAsync(client, "reservada@spearow.app", "reservada");
        await RegisterConfirmedAsync(client, "curioso@spearow.app", "curioso");
        var reserved = await LoginAsync(client, "reservada@spearow.app", Password);
        var viewer = await LoginAsync(client, "curioso@spearow.app", Password);

        var updated = await SendAsync(client, HttpMethod.Put, "/api/account/privacy",
            new UpdatePrivacyRequest(true, false, false, false, FriendListVisibility.Friends), reserved);
        Assert.That(updated.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        var discover = await SendAsync<object?>(client, HttpMethod.Get, "/api/friends", null, viewer);
        Assert.That(await discover.Content.ReadAsStringAsync(), Does.Not.Contain("reservada"));

        var request = await SendAsync<object?>(
            client, HttpMethod.Post, $"/api/friends/requests/{reserved.PlayerId}", null, viewer);
        Assert.That(request.StatusCode, Is.EqualTo(HttpStatusCode.Conflict));

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var friendship = Friendship.CreatePending(viewer.PlayerId, reserved.PlayerId, DateTimeOffset.UtcNow);
            friendship.Accept(reserved.PlayerId, DateTimeOffset.UtcNow);
            db.Friendships.Add(friendship);
            await db.SaveChangesAsync();
        }

        var shelf = await SendAsync<object?>(client, HttpMethod.Get, "/api/profiles/reservada/shelf", null, viewer);
        Assert.That(shelf.StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));

        var profile = await SendAsync<object?>(client, HttpMethod.Get, "/api/profiles/reservada", null, viewer);
        var dto = await profile.Content.ReadFromJsonAsync<PublicProfileDto>();
        Assert.That(dto!.IsActivityHidden, Is.True);
    }

    [Test]
    public async Task FriendListVisibility_ControlsWhoCanOpenTheList()
    {
        var client = CreateClient();
        await RegisterConfirmedAsync(client, "dona@spearow.app", "dona");
        await RegisterConfirmedAsync(client, "visita@spearow.app", "visita");
        var owner = await LoginAsync(client, "dona@spearow.app", Password);
        var stranger = await LoginAsync(client, "visita@spearow.app", Password);

        async Task<HttpStatusCode> ListAsAsync(Session session) =>
            (await SendAsync<object?>(client, HttpMethod.Get, "/api/profiles/dona/friends", null, session)).StatusCode;
        async Task SetAsync(FriendListVisibility visibility) =>
            await SendAsync(client, HttpMethod.Put, "/api/account/privacy",
                new UpdatePrivacyRequest(true, true, true, true, visibility), owner);

        Assert.That(await ListAsAsync(stranger), Is.EqualTo(HttpStatusCode.Forbidden));

        await SetAsync(FriendListVisibility.Everyone);
        Assert.That(await ListAsAsync(stranger), Is.EqualTo(HttpStatusCode.OK));

        await SetAsync(FriendListVisibility.Nobody);
        Assert.That(await ListAsAsync(stranger), Is.EqualTo(HttpStatusCode.Forbidden));
        Assert.That(await ListAsAsync(owner), Is.EqualTo(HttpStatusCode.OK));
    }

    [Test]
    public async Task ChangeUsername_FreesTheOldOne_AndWaitsSixMonthsForTheNextChange()
    {
        var client = CreateClient();
        await RegisterConfirmedAsync(client, "troca@spearow.app", "antigonick");
        await RegisterConfirmedAsync(client, "outro@spearow.app", "ocupadonick");
        var session = await LoginAsync(client, "troca@spearow.app", Password);

        Task<HttpResponseMessage> ChangeAsync(string username) => SendAsync(client, HttpMethod.Put,
            "/api/account/username", new ChangeUsernameRequest(username, Password), session);

        Assert.That((await ChangeAsync("OcupadoNick")).StatusCode, Is.EqualTo(HttpStatusCode.Conflict));
        Assert.That((await ChangeAsync("..")).StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        Assert.That((await ChangeAsync("NovoNick")).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        Assert.That((await ChangeAsync("maisum")).StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var reused = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Jogador", "antigonick", "herdeiro@spearow.app", Password));
        Assert.That(reused.StatusCode, Is.EqualTo(HttpStatusCode.Created));
    }

    [Test]
    public async Task Login_WarnsAboutUnknownDevices_ButNotTheFirstNorAKnownOne()
    {
        var client = CreateClient();
        await RegisterConfirmedAsync(client, "alerta@spearow.app", "alertauser");

        async Task<string> LoginWithAsync(string? deviceCookie)
        {
            var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login")
            {
                Content = JsonContent.Create(new LoginRequest("alerta@spearow.app", Password))
            };
            if (deviceCookie is not null) request.Headers.Add("Cookie", deviceCookie);
            var response = await client.SendAsync(request);
            Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));
            return response.Headers.GetValues("Set-Cookie")
                .First(h => h.StartsWith("spearow_device="))
                .Split(';')[0];
        }

        var first = await LoginWithAsync(null);
        await LoginWithAsync(first);
        Assert.That(_emailSender.Sent, Is.Empty);

        var second = await LoginWithAsync(null);
        await LoginWithAsync(second);
        Assert.That(_emailSender.Sent.Select(m => m.To), Is.EqualTo(new[] { "alerta@spearow.app" }));
    }

    [Test]
    public async Task Export_ReturnsOwnDataWithoutCredentials()
    {
        var client = CreateClient();
        await RegisterConfirmedAsync(client, "exporta@spearow.app", "exporta");
        var session = await LoginAsync(client, "exporta@spearow.app", Password);

        var response = await SendAsync<object?>(client, HttpMethod.Get, "/api/account/export", null, session);

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var json = await response.Content.ReadAsStringAsync();
        Assert.That(json, Does.Contain("exporta@spearow.app").And.Contain("\"shelf\"").And.Contain("\"sessions\""));
        Assert.That(json.ToLowerInvariant(), Does.Not.Contain("password").And.Not.Contain("hash"));
    }

    private string LastCode() =>
        _emailSender.Sent.Select(m => Regex.Match(m.Text, @"\b\d{6}\b")).Last(m => m.Success).Value;

    private const string Password = "SenhaForte!2026";

    private sealed record Session(Guid PlayerId, string AccessToken, string Cookie);

    private HttpClient CreateClient() =>
        _factory.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = false });

    private async Task RegisterConfirmedAsync(HttpClient client, string email, string username)
    {
        await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Jogador", username, email, Password));
        await client.PostAsJsonAsync("/api/auth/confirm-email",
            new ConfirmEmailRequest(_emailSender.LastToken!));
    }

    private static async Task<Session> LoginAsync(HttpClient client, string email, string password)
    {
        var response = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest(email, password));
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var payload = await response.Content.ReadFromJsonAsync<AuthTokenResponse>();
        return new Session(payload!.PlayerId, payload.AccessToken, ExtractRefreshCookie(response));
    }

    private static Task<HttpResponseMessage> SendAsync<T>(
        HttpClient client, HttpMethod method, string path, T body, Session session)
    {
        var request = new HttpRequestMessage(method, path) { Content = JsonContent.Create(body) };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", session.AccessToken);
        request.Headers.Add("Cookie", session.Cookie);
        return client.SendAsync(request);
    }

    private static Task<HttpResponseMessage> RefreshAsync(HttpClient client, string cookie)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh");
        request.Headers.Add("Cookie", cookie);
        return client.SendAsync(request);
    }

    private static string ExtractRefreshCookie(HttpResponseMessage resp)
    {
        var header = resp.Headers.GetValues("Set-Cookie").First(h => h.StartsWith("spearow_refresh="));
        return header.Split(';')[0];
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
