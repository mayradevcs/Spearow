using System.Net;
using System.Net.Http.Json;
using Application.DTOs;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using OtpNet;

namespace Api.Tests;

[TestFixture]
public class TwoFactorIntegrationTests
{
    private const string Email = "duas@spearow.app";
    private const string Password = "SenhaForte!2026";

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
        // O cookie de sessão é Secure: só volta em https, como no site.
        _factory.ClientOptions.BaseAddress = new Uri("https://localhost");
    }

    [TearDown]
    public void TearDown()
    {
        _factory.Dispose();
        _connection.Dispose();
    }

    [Test]
    public async Task Login_AsksForTheCode_AndNeverAcceptsItTwice()
    {
        var (client, secret, _) = await EnableAsync();

        Assert.That(await LoginStatusAsync(client, null), Is.EqualTo(HttpStatusCode.PreconditionRequired));
        Assert.That(await LoginStatusAsync(client, "000000x"), Is.EqualTo(HttpStatusCode.UnprocessableEntity));

        // O da ativação já foi gasto; o da janela seguinte ainda é aceito.
        var next = Code(secret, 30);
        Assert.That(await LoginStatusAsync(client, next), Is.EqualTo(HttpStatusCode.OK));
        Assert.That(await LoginStatusAsync(client, next), Is.EqualTo(HttpStatusCode.UnprocessableEntity));
    }

    [Test]
    public async Task RecoveryCode_WorksOnce_InAnyCasing()
    {
        var (client, _, codes) = await EnableAsync();
        var typed = codes[0].Replace("-", " ").ToLowerInvariant();

        Assert.That(await LoginStatusAsync(client, typed), Is.EqualTo(HttpStatusCode.OK));
        Assert.That(await LoginStatusAsync(client, codes[0]), Is.EqualTo(HttpStatusCode.UnprocessableEntity));

        var status = await client.GetFromJsonAsync<TwoFactorStatusDto>("/api/account/two-factor");
        Assert.That(status, Is.EqualTo(new TwoFactorStatusDto(true, codes.Count - 1)));
    }

    [Test]
    public async Task Disable_NeedsPasswordAndCode_AndLoginStopsAsking()
    {
        var (client, _, codes) = await EnableAsync();

        var wrong = await client.PostAsJsonAsync("/api/account/two-factor/disable",
            new TwoFactorConfirmationRequest("errada-123", codes[0]));
        Assert.That(wrong.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var disabled = await client.PostAsJsonAsync("/api/account/two-factor/disable",
            new TwoFactorConfirmationRequest(Password, codes[0]));
        Assert.That(disabled.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        Assert.That(await LoginStatusAsync(client, null), Is.EqualTo(HttpStatusCode.OK));
    }

    [Test]
    public async Task Secret_IsNotStoredInClear_AndSetupAloneDoesNotChangeLogin()
    {
        var (client, _) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, Email, "duasetapas");
        var setup = await SetupAsync(client);

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var stored = await db.UserTwoFactors.AsNoTracking().SingleAsync();

        Assert.That(stored.ProtectedSecret, Does.Not.Contain(setup.Secret));
        Assert.That(setup.QrCodeDataUrl, Does.StartWith("data:image/png;base64,"));
        Assert.That(await LoginStatusAsync(client, null), Is.EqualTo(HttpStatusCode.OK));
    }

    [Test]
    public async Task Staff_HasNoPowers_UntilTheSecondStepIsOn()
    {
        var (client, auth) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, Email, "duasetapas");
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            (await db.Users.SingleAsync(u => u.Id == auth.PlayerId)).ChangeRole(UserRole.Moderator);
            await db.SaveChangesAsync();
        }

        Assert.That((await client.GetAsync("/api/staff/people")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
        var before = await client.GetFromJsonAsync<PlayerProfileDto>("/api/profile");
        Assert.That(before!.TwoFactorRequired, Is.True);

        var setup = await SetupAsync(client);
        await client.PostAsJsonAsync("/api/account/two-factor/enable", new EnableTwoFactorRequest(Code(setup.Secret)));

        Assert.That((await client.GetAsync("/api/staff/people")).StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var after = await client.GetFromJsonAsync<PlayerProfileDto>("/api/profile");
        Assert.That(after!.TwoFactorRequired, Is.False);
    }

    private async Task<(HttpClient Client, string Secret, IReadOnlyList<string> Codes)> EnableAsync()
    {
        var (client, _) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, Email, "duasetapas");
        var setup = await SetupAsync(client);

        var enabled = await client.PostAsJsonAsync("/api/account/two-factor/enable",
            new EnableTwoFactorRequest(Code(setup.Secret)));
        Assert.That(enabled.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var codes = (await enabled.Content.ReadFromJsonAsync<RecoveryCodesDto>())!.Codes;
        return (client, setup.Secret, codes);
    }

    private static async Task<TwoFactorSetupDto> SetupAsync(HttpClient client)
    {
        var response = await client.PostAsJsonAsync("/api/account/two-factor/setup",
            new TwoFactorPasswordRequest(Password));
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        return (await response.Content.ReadFromJsonAsync<TwoFactorSetupDto>())!;
    }

    private static string Code(string secret, int secondsAhead = 0) =>
        new Totp(Base32Encoding.ToBytes(secret)).ComputeTotp(DateTime.UtcNow.AddSeconds(secondsAhead));

    private static async Task<HttpStatusCode> LoginStatusAsync(HttpClient client, string? code) =>
        (await client.PostAsJsonAsync("/api/auth/login", new LoginRequest(Email, Password, code))).StatusCode;
}
