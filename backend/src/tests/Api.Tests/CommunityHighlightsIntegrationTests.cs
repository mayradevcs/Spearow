using System.Net;
using System.Net.Http.Json;
using Api.Features.Community;
using Api.Features.Sessions;
using Api.Features.Shelf;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public sealed class CommunityHighlightsIntegrationTests
{
    private const string Url = "/api/community/highlights";

    private SqliteConnection _connection = null!;
    private WebApplicationFactory<Program> _factory = null!;
    private HttpClient _mayra = null!;
    private HttpClient _lucas = null!;

    [SetUp]
    public void SetUp()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();
        _factory = ApiTestHost.CreateFactory(_connection);
        _mayra = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");
        _lucas = _factory.CreateAuthenticatedClient(DatabaseSeeder.SecondaryPlayerId, "lucas");
    }

    [TearDown]
    public void TearDown()
    {
        _mayra.Dispose();
        _lucas.Dispose();
        _factory.Dispose();
        _connection.Dispose();
    }

    [Test]
    public async Task Highlights_ListsOnlyGamesWithTwoPlayers_AndCountsTheFeatured()
    {
        foreach (var client in new[] { _mayra, _lucas })
        {
            var shared = await AddGameAsync(client, 8001, "Jogo Comum", GameStatus.Playing);
            await LogSessionAsync(client, shared.GameId);
        }

        var solo = await AddGameAsync(_mayra, 8002, "Jogo Solo", GameStatus.Playing);
        await LogSessionAsync(_mayra, solo.GameId);

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var common = await db.Games.SingleAsync(g => g.IgdbId == 8001);
            db.HomeHighlights.Add(Domain.Entities.HomeHighlight.Create(common.Id, "/api/media/banners/x.webp"));
            await db.SaveChangesAsync();
        }

        var result = await _mayra.GetFromJsonAsync<GetCommunityHighlights.Response>(Url);

        var top = result!.TopGames.Single();
        Assert.That(result.Game.Title, Is.EqualTo("Jogo Comum"));
        Assert.That(top.Title, Is.EqualTo("Jogo Comum"));
        Assert.That((top.PlayerCount, top.PlayingNowCount), Is.EqualTo((2, 2)));
        Assert.That(top.PlayingNowNames, Has.Count.EqualTo(2));
        Assert.That(result.Featured, Is.EqualTo(new GetCommunityHighlights.FeaturedNumbers(2, 0, 0)));
    }

    [Test]
    public async Task Highlights_CountsButDoesNotNameWhoHidesActivity()
    {
        foreach (var client in new[] { _mayra, _lucas })
        {
            var shared = await AddGameAsync(client, 8001, "Jogo Comum", GameStatus.Playing);
            await LogSessionAsync(client, shared.GameId);
        }

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var lucas = await db.Users.SingleAsync(u => u.Id == DatabaseSeeder.SecondaryPlayerId);
            lucas.UpdatePrivacy(
                isProfilePublic: true,
                isListedInDiscover: true,
                showActivityToFriends: false,
                allowFriendRequests: true,
                friendListVisibility: FriendListVisibility.Friends);
            await db.SaveChangesAsync();
        }

        var result = await _mayra.GetFromJsonAsync<GetCommunityHighlights.Response>(Url);

        var top = result!.TopGames.Single();
        Assert.That(top.PlayingNowCount, Is.EqualTo(2));
        Assert.That(top.PlayingNowNames, Has.Count.EqualTo(1));
    }

    [Test]
    public async Task Highlights_RequiresAuthentication()
    {
        var response = await _factory.CreateClient().GetAsync(Url);
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));
    }

    private static async Task<AddGameToShelf.Response> AddGameAsync(
        HttpClient client, int igdbId, string title, GameStatus status)
    {
        var response = await client.PostAsJsonAsync(
            "/api/shelf",
            new ShelfPost(igdbId, title, $"jogo-{igdbId}", null, 2024, Platform: "PS5", Status: status));
        Assert.That(response.IsSuccessStatusCode, Is.True);
        return (await response.Content.ReadFromJsonAsync<AddGameToShelf.Response>())!;
    }

    private static async Task LogSessionAsync(HttpClient client, Guid gameId)
    {
        var response = await client.PostAsJsonAsync(
            "/api/sessions",
            new SessionPost(ShelfEntryId: gameId, DurationMinutes: 30, CheckpointNote: null));
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Created));
    }
}
