using System.Net;
using System.Net.Http.Json;
using Application.DTOs;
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
public class ProfileRulesAndOwnerIntegrationTests
{
    private const string Password = "SenhaForte!2026";
    private const string OwnerPassword = "senha-longa-do-dono-2026";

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

    [TestCase("spearow")]
    [TestCase("may_x")]
    [TestCase("lifeisstrange")]
    [TestCase("hollowknight")]
    public async Task Register_RefusesReservedForbiddenAndGameNames(string username)
    {
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.DurationCatalogEntries.Add(DurationCatalogEntry.Create("Life is Strange", null, null, 2015, 60, null, null));
            await db.SaveChangesAsync();
        }

        // "hollowknight" vem dos jogos semeados no ambiente de teste.
        var response = await _factory.CreateClient().PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Jogador", username, "novo@spearow.app", Password));

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }

    [TestCase("life.isstrange")]
    [TestCase("lifeisstrange100")]
    public async Task Register_AllowsVariationsOfAGameName(string username)
    {
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.DurationCatalogEntries.Add(DurationCatalogEntry.Create("Life is Strange", null, null, 2015, 60, null, null));
            await db.SaveChangesAsync();
        }

        var response = await _factory.CreateClient().PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Jogador", username, "novo@spearow.app", Password));

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Created));
    }

    [Test]
    public async Task ProfileAndUsernameChanges_RefuseWhatRegistrationWouldRefuse_AndSaveNothing()
    {
        var (client, _) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "regras@spearow.app", "regras");

        var badName = await client.PutAsJsonAsync("/api/profile", new UpdateProfileRequest("Привет", null, null));
        var badBio = await client.PutAsJsonAsync("/api/profile", new UpdateProfileRequest("Jogador", "seu otário", null));
        var badOnboarding = await client.PostAsJsonAsync("/api/me/onboarding/complete", new { displayName = "may🎮" });
        var badHandle = await client.PutAsJsonAsync("/api/account/username", new ChangeUsernameRequest("hollowknight", Password));

        Assert.Multiple(() =>
        {
            Assert.That(badName.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
            Assert.That(badBio.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
            Assert.That(badOnboarding.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
            Assert.That(badHandle.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        });

        var profile = await client.GetFromJsonAsync<PlayerProfileDto>("/api/profile");
        Assert.That((profile!.DisplayName, profile.Bio, profile.Username), Is.EqualTo(("Jogador Teste", (string?)null, "regras")));
    }

    [Test]
    public async Task OwnerAccount_IsCreatedOnceFromConfiguration_AndCanSignIn()
    {
        using var first = WithOwner(OwnerPassword);
        var login = await first.CreateClient().PostAsJsonAsync("/api/auth/login",
            new LoginRequest("dono@spearow.app", OwnerPassword));
        Assert.That(login.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        // Outra subida, com outra senha no .env, não recria nem troca nada.
        using var second = WithOwner("outra-senha-bem-longa-2026");
        var stillOld = await second.CreateClient().PostAsJsonAsync("/api/auth/login",
            new LoginRequest("dono@spearow.app", OwnerPassword));
        Assert.That(stillOld.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        using var scope = second.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var owners = await db.Users.AsNoTracking().Where(u => u.Role == UserRole.Owner).ToListAsync();
        Assert.That(owners.Select(u => u.Username), Is.EqualTo(new[] { "spearow" }));
    }

    [Test]
    public async Task OwnerAccount_IsNotCreatedWithAShortPassword()
    {
        using var factory = WithOwner("curta123");
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        Assert.That(await db.Users.AnyAsync(u => u.NormalizedUsername == "spearow"), Is.False);
    }

    private WebApplicationFactory<Program> WithOwner(string password) =>
        _factory.WithWebHostBuilder(builder =>
        {
            builder.UseSetting("Owner:Email", "dono@spearow.app");
            builder.UseSetting("Owner:Password", password);
        });
}
