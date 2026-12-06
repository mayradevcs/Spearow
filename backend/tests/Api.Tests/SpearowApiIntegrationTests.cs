using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using Application.DTOs;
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
public class SpearowApiIntegrationTests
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
    public async Task Health_And_OpenApi_AreAccessible_WithoutAuth()
    {
        var client = _factory.CreateClient();

        var health = await client.GetAsync("/health");
        Assert.That(health.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var openApi = await client.GetAsync("/openapi/v1.json");
        Assert.That(openApi.StatusCode, Is.EqualTo(HttpStatusCode.OK));
    }

    [Test]
    public async Task ProtectedEndpoints_RequireJwt_AndIsolateUsers_IdorPrevention()
    {
        var client = _factory.CreateClient();
        var unauth = await client.GetAsync("/api/shelf");
        Assert.That(unauth.StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));

        var userA = DatabaseSeeder.DefaultPlayerId;
        var userB = DatabaseSeeder.SecondaryPlayerId;

        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", CreateJwt(userA, "mayra"));

        var catalog = await client.GetFromJsonAsync<List<CatalogGameDto>>("/api/catalog");
        Assert.That(catalog, Is.Not.Null.And.Count.GreaterThanOrEqualTo(5));

        var shelfA = await client.GetFromJsonAsync<List<ShelfEntryDto>>("/api/shelf");
        Assert.That(shelfA, Is.Not.Null.And.Count.GreaterThan(0));

        // User B tenta registrar sessão em entrada da estante do User A -> 404 (IDOR bloqueado)
        var clientB = _factory.CreateClient();
        clientB.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", CreateJwt(userB, "lucas"));

        var entryOfA = shelfA![0].Id;
        var idorAttempt = await clientB.PostAsJsonAsync(
            $"/api/shelf/{entryOfA}/sessions",
            new LogProgressRequest(50, 30, "hack", null));

        Assert.That(idorAttempt.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    [Test]
    public async Task ShelfWorkflow_Add_LogProgress_And_ManualComplete_WorksWithGuidDtos()
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", CreateJwt(DatabaseSeeder.DefaultPlayerId, "mayra"));

        var catalog = await client.GetFromJsonAsync<List<CatalogGameDto>>("/api/catalog");
        var shelf = await client.GetFromJsonAsync<List<ShelfEntryDto>>("/api/shelf");
        var ownedIds = shelf!.Select(s => s.GameId).ToHashSet();
        var unowned = catalog!.First(g => !ownedIds.Contains(g.Id));

        var addResp = await client.PostAsJsonAsync("/api/shelf",
            new AddToShelfRequest(unowned.Id, "Emulador", "jogando-agora"));
        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var created = await addResp.Content.ReadFromJsonAsync<ShelfEntryDto>();
        Assert.That(created, Is.Not.Null);
        Assert.That(created!.Id.Version, Is.EqualTo(7));
        Assert.That(created.Platform, Is.EqualTo("Emulador"));

        var logResp = await client.PostAsJsonAsync($"/api/shelf/{created.Id}/sessions",
            new LogProgressRequest(100, 45, "Finalizado!", null));
        Assert.That(logResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var afterLog = await logResp.Content.ReadFromJsonAsync<ShelfEntryDto>();
        Assert.That(afterLog!.Status, Is.EqualTo("jogando-agora"));

        var completeResp = await client.PostAsJsonAsync($"/api/shelf/{created.Id}/complete",
            new CompleteGameRequest(true, false, 2026));
        Assert.That(completeResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var completed = await completeResp.Content.ReadFromJsonAsync<ShelfEntryDto>();
        Assert.That(completed!.Status, Is.EqualTo("finalizados"));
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
