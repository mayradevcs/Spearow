using System.Net;
using System.Net.Http.Json;
using Application.DTOs;
using Infrastructure.Data;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public class AuthSecurityIntegrationTests
{
    private SqliteConnection _connection = null!;
    private WebApplicationFactory<Program> _factory = null!;
    private CapturingEmailSender _emailSender = null!;

    [SetUp]
    public void SetUp()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();
        _emailSender = new CapturingEmailSender();

        _factory = ApiTestHost.CreateFactory(_connection, _emailSender);
    }

    [TearDown]
    public void TearDown()
    {
        _factory.Dispose();
        _connection.Dispose();
    }

    [Test]
    public async Task Register_RequiresEmailConfirmation_BeforeLogin_403UntilPostConfirmEmail()
    {
        var client = _factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            HandleCookies = false
        });

        var registerResp = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Novo Jogador", "novojogador", "novo@spearow.app", "SenhaForte!2026"));
        Assert.That(registerResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        Assert.That(_emailSender.LastToken, Is.Not.Null.And.Not.Empty);

        // Login antes de confirmar e-mail -> 403 Forbidden
        var unconfirmedLogin = await client.PostAsJsonAsync("/api/auth/login",
            new LoginRequest("novo@spearow.app", "SenhaForte!2026"));
        Assert.That(unconfirmedLogin.StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));

        // GET /api/auth/confirm-email nunca deve existir (405 ou 404)
        var getConfirm = await client.GetAsync($"/api/auth/confirm-email?token={_emailSender.LastToken}");
        Assert.That(getConfirm.StatusCode, Is.Not.EqualTo(HttpStatusCode.OK));

        // POST /api/auth/confirm-email confirma conta
        var postConfirm = await client.PostAsJsonAsync("/api/auth/confirm-email",
            new ConfirmEmailRequest(_emailSender.LastToken!));
        Assert.That(postConfirm.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        // Login após confirmação -> 200 OK com JWT e cookie HttpOnly; Secure; SameSite=Strict
        var loginResp = await client.PostAsJsonAsync("/api/auth/login",
            new LoginRequest("novo@spearow.app", "SenhaForte!2026"));
        Assert.That(loginResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var authPayload = await loginResp.Content.ReadFromJsonAsync<AuthTokenResponse>();
        Assert.That(authPayload, Is.Not.Null);
        Assert.That(authPayload!.AccessToken, Is.Not.Empty);

        var setCookie = loginResp.Headers.GetValues("Set-Cookie").First();
        Assert.That(setCookie, Does.Contain("HttpOnly").IgnoreCase);
        Assert.That(setCookie, Does.Contain("Secure").IgnoreCase);
        Assert.That(setCookie, Does.Contain("SameSite=Strict").IgnoreCase);
    }

    [Test]
    public async Task RefreshTokenRotation_DetectsReuse_AndRevokesEntireFamily()
    {
        var client = _factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            HandleCookies = false
        });

        await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Mayra Auth", "mayraauth", "auth@spearow.app", "SenhaForte!2026"));
        await client.PostAsJsonAsync("/api/auth/confirm-email",
            new ConfirmEmailRequest(_emailSender.LastToken!));

        var loginResp = await client.PostAsJsonAsync("/api/auth/login",
            new LoginRequest("auth@spearow.app", "SenhaForte!2026"));
        var cookie1 = ExtractRefreshCookie(loginResp);

        // Rotação legítima 1 -> emite cookie2
        var refresh1Req = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh");
        refresh1Req.Headers.Add("Cookie", cookie1);
        var refresh1Resp = await client.SendAsync(refresh1Req);
        Assert.That(refresh1Resp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var cookie2 = ExtractRefreshCookie(refresh1Resp);

        // Reuso malicioso do cookie1 já rotacionado -> 401 e revoga família inteira
        var reuseReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh");
        reuseReq.Headers.Add("Cookie", cookie1);
        var reuseResp = await client.SendAsync(reuseReq);
        Assert.That(reuseResp.StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));

        // cookie2 (da mesma família) também deve estar revogado agora -> 401
        var victimReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh");
        victimReq.Headers.Add("Cookie", cookie2);
        var victimResp = await client.SendAsync(victimReq);
        Assert.That(victimResp.StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));
    }

    private static string ExtractRefreshCookie(HttpResponseMessage resp)
    {
        var header = resp.Headers.GetValues("Set-Cookie").First(h => h.StartsWith("spearow_refresh="));
        return header.Split(';')[0];
    }
}
