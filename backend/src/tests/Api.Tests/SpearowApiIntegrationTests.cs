using System.Net;
using System.Net.Http.Json;
using Api.Features.Shelf;
using Application.DTOs;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public class SpearowApiIntegrationTests
{
    private SqliteConnection _connection = null!;
    private WebApplicationFactory<Program> _factory = null!;

    [SetUp]
    public void SetUp()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();

        _factory = ApiTestHost.CreateFactory(_connection);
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
        Assert.That(await health.Content.ReadAsStringAsync(), Does.Contain("healthy"));

        var openApi = await client.GetAsync("/openapi/v1.json");
        Assert.That(openApi.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That(await openApi.Content.ReadAsStringAsync(), Does.Contain("/api/shelf"));
    }

    [Test]
    public async Task ProtectedEndpoints_RequireJwt_AndIsolateUsers_IdorPrevention()
    {
        var client = _factory.CreateClient();
        var unauth = await client.GetAsync("/api/shelf");
        Assert.That(unauth.StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));

        var userA = DatabaseSeeder.DefaultPlayerId;
        var userB = DatabaseSeeder.SecondaryPlayerId;

        client = _factory.CreateAuthenticatedClient(userA, "mayra");

        var catalog = await client.GetFromJsonAsync<List<CatalogListItemDto>>("/api/catalog");
        Assert.That(catalog, Is.Not.Null.And.Count.GreaterThanOrEqualTo(5));

        var addResp = await client.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(215206, "Silent Hill 2", "silent-hill-2", null, 2024));
        Assert.That(addResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var added = await addResp.Content.ReadFromJsonAsync<AddGameToShelf.Response>();

        // User B tenta alterar status do jogo na estante do User A -> 404 (IDOR bloqueado)
        var clientB = _factory.CreateAuthenticatedClient(userB, "lucas");

        var idorAttempt = await clientB.PatchAsJsonAsync(
            $"/api/shelf/{added!.GameId}/status",
            new UpdateShelfStatus.Request(GameStatus.Completed));

        Assert.That(idorAttempt.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    [Test]
    public async Task Profile_GetAndPut_UpdatesEditableFieldsAndAvatar_WithoutChangingUniqueUsername()
    {
        var client = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        var initial = await client.GetFromJsonAsync<PlayerProfileDto>("/api/profile");
        Assert.That(initial, Is.Not.Null);
        Assert.That(initial!.Username, Is.EqualTo("mayra"));
        Assert.That(initial.Archetypes, Is.Not.Null);
        Assert.That(initial.Archetypes!.MinimumCompletedRunsRequired, Is.EqualTo(3));

        const string sampleDataUrl =
            "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGPojvkGAANTAd5l+BR8AAAAAElFTkSuQmCC";

        var updateResp = await client.PutAsJsonAsync(
            "/api/profile",
            new UpdateProfileRequest(
                DisplayName: "Mayra HUD",
                Bio: "Zerando RPGs clássicos sem pressa.",
                FavoritePlatform: "Switch",
                AvatarUrl: sampleDataUrl,
                GamerTitle: "Exploradora de RPGs",
                BannerStyle: "cyber-grid"));

        Assert.That(updateResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var updated = await updateResp.Content.ReadFromJsonAsync<PlayerProfileDto>();
        Assert.That(updated, Is.Not.Null);
        Assert.That(updated!.DisplayName, Is.EqualTo("Mayra HUD"));
        Assert.That(updated.Username, Is.EqualTo("mayra"));
        Assert.That(updated.Bio, Is.EqualTo("Zerando RPGs clássicos sem pressa."));
        Assert.That(updated.FavoritePlatform, Is.EqualTo("Switch"));
        // A foto vira arquivo no servidor; o perfil guarda só o caminho.
        Assert.That(updated.AvatarUrl, Does.StartWith("/api/media/avatars/"));
        var photo = await client.GetAsync(updated.AvatarUrl);
        Assert.That(photo.Content.Headers.ContentType?.MediaType, Is.EqualTo("image/webp"));
        Assert.That(updated.GamerTitle, Is.EqualTo("Exploradora de RPGs"));
        Assert.That(updated.BannerStyle, Is.EqualTo("cyber-grid"));

        var reloaded = await client.GetFromJsonAsync<PlayerProfileDto>("/api/profile");
        Assert.That(reloaded!.DisplayName, Is.EqualTo("Mayra HUD"));
        Assert.That(reloaded.Username, Is.EqualTo("mayra"));
        Assert.That(reloaded.AvatarUrl, Is.EqualTo(updated.AvatarUrl));
        Assert.That(reloaded.GamerTitle, Is.EqualTo("Exploradora de RPGs"));
        Assert.That(reloaded.BannerStyle, Is.EqualTo("cyber-grid"));

        // Rejeita esquema perigoso em AvatarUrl
        var invalidResp = await client.PutAsJsonAsync(
            "/api/profile",
            new UpdateProfileRequest(
                DisplayName: "Mayra HUD",
                Bio: "Teste",
                FavoritePlatform: "PC",
                AvatarUrl: "javascript:alert(1)"));
        Assert.That(invalidResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        // Texto que se diz imagem mas não abre como imagem é recusado
        var brokenResp = await client.PutAsJsonAsync(
            "/api/profile",
            new UpdateProfileRequest(
                DisplayName: "Mayra HUD",
                Bio: "Teste",
                FavoritePlatform: "PC",
                AvatarUrl: "data:image/png;base64,bmFvIGUgaW1hZ2Vt"));
        Assert.That(brokenResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        // Foto só por envio de arquivo: link externo é recusado
        var linkResp = await client.PutAsJsonAsync(
            "/api/profile",
            new UpdateProfileRequest(
                DisplayName: "Mayra HUD",
                Bio: "Teste",
                FavoritePlatform: "PC",
                AvatarUrl: "https://example.com/avatar.png"));
        Assert.That(linkResp.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }
}
