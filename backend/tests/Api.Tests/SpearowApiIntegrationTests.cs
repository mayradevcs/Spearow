using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using Api.Features.Sessions;
using Api.Features.Shelf;
using Application.DTOs;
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

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new AddGameToShelf.Request(215206, "Silent Hill 2", "silent-hill-2", null, 2024));
        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var added = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();

        // User B tenta alterar status do jogo na estante do User A -> 404 (IDOR bloqueado)
        var clientB = _factory.CreateClient();
        clientB.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", CreateJwt(userB, "lucas"));

        var idorAttempt = await clientB.PatchAsJsonAsync(
            $"/api/shelf/{added!.GameId}/status",
            new UpdateShelfStatus.Request(GameStatus.Completed));

        Assert.That(idorAttempt.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    [Test]
    public async Task Profile_GetAndPut_UpdatesEditableFieldsAndAvatar_WithoutChangingUniqueUsername()
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", CreateJwt(DatabaseSeeder.DefaultPlayerId, "mayra"));

        var initial = await client.GetFromJsonAsync<PlayerProfileDto>("/api/profile");
        Assert.That(initial, Is.Not.Null);
        Assert.That(initial!.Username, Is.EqualTo("mayra"));
        Assert.That(initial.Archetypes, Is.Not.Null);
        Assert.That(initial.Archetypes!.MinimumCompletedRunsRequired, Is.EqualTo(8));

        const string sampleDataUrl =
            "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8XQAAAAASUVORK5CYII=";

        var updateResp = await client.PutAsJsonAsync(
            "/api/profile",
            new UpdateProfileRequest(
                DisplayName: "Mayra HUD",
                Bio: "Zerando RPGs clássicos sem pressa.",
                FavoritePlatform: "Switch",
                AvatarColor: "amber",
                AvatarUrl: sampleDataUrl,
                IsPublicProfile: true,
                GamerTitle: "Exploradora de RPGs",
                BannerStyle: "cyber-grid"));

        Assert.That(updateResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var updated = await updateResp.Content.ReadFromJsonAsync<PlayerProfileDto>();
        Assert.That(updated, Is.Not.Null);
        Assert.That(updated!.DisplayName, Is.EqualTo("Mayra HUD"));
        Assert.That(updated.Username, Is.EqualTo("mayra"));
        Assert.That(updated.Bio, Is.EqualTo("Zerando RPGs clássicos sem pressa."));
        Assert.That(updated.FavoritePlatform, Is.EqualTo("Switch"));
        Assert.That(updated.AvatarColor, Is.EqualTo("amber"));
        Assert.That(updated.AvatarUrl, Is.EqualTo(sampleDataUrl));
        Assert.That(updated.GamerTitle, Is.EqualTo("Exploradora de RPGs"));
        Assert.That(updated.BannerStyle, Is.EqualTo("cyber-grid"));

        var reloaded = await client.GetFromJsonAsync<PlayerProfileDto>("/api/profile");
        Assert.That(reloaded!.DisplayName, Is.EqualTo("Mayra HUD"));
        Assert.That(reloaded.Username, Is.EqualTo("mayra"));
        Assert.That(reloaded.AvatarUrl, Is.EqualTo(sampleDataUrl));
        Assert.That(reloaded.GamerTitle, Is.EqualTo("Exploradora de RPGs"));
        Assert.That(reloaded.BannerStyle, Is.EqualTo("cyber-grid"));

        // Rejeita esquema perigoso em AvatarUrl
        var invalidResp = await client.PutAsJsonAsync(
            "/api/profile",
            new UpdateProfileRequest(
                DisplayName: "Mayra HUD",
                Bio: "Teste",
                FavoritePlatform: "PC",
                AvatarColor: "violet",
                AvatarUrl: "javascript:alert(1)"));
        Assert.That(invalidResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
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
