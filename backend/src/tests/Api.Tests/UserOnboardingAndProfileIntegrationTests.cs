using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Api.Features.Shelf;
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
public class UserOnboardingAndProfileIntegrationTests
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
    public async Task Register_SetsCreatedAtUtcInUtc_TracksLastLogin_AndLeavesOnboardingPending()
    {
        var before = DateTimeOffset.UtcNow;
        var (client, _) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "novo_onb@spearow.app", "novoonb");
        var after = DateTimeOffset.UtcNow;

        var profile = await client.GetFromJsonAsync<PlayerProfileDto>("/api/profile");
        Assert.That(profile, Is.Not.Null);
        Assert.That(profile!.CreatedAtUtc, Is.GreaterThanOrEqualTo(before.AddSeconds(-2)));
        Assert.That(profile.CreatedAtUtc, Is.LessThanOrEqualTo(after.AddSeconds(2)));
        Assert.That(profile.CreatedAtUtc.Offset, Is.EqualTo(TimeSpan.Zero));
        Assert.That(profile.LastLoginAtUtc, Is.Not.Null);
        Assert.That(profile.OnboardingCompletedAtUtc, Is.Null);
        Assert.That(profile.IsProfilePublic, Is.True);
    }

    [Test]
    public async Task CompleteOnboarding_WithOptionalPayload_UpdatesProfileAndIsIdempotent()
    {
        var (client, _) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "onb_full@spearow.app", "onbfull");

        Guid favGameId;
        Guid guiltyGameId;
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var game = Game.Create(99101, "Chrono Trigger", "chrono-trigger", null, 1995);
            var guilty = Game.Create(99102, "Sonic 06", "sonic-06", null, 2006);
            db.Games.AddRange(game, guilty);
            await db.SaveChangesAsync();
            favGameId = game.Id;
            guiltyGameId = guilty.Id;
        }

        var firstResp = await client.PostAsJsonAsync("/api/me/onboarding/complete", new
        {
            bio = "Curto JRPGs clássicos",
            favoritePlatform = "Xbox Series",
            ownedPlatforms = new[] { "Xbox Series", "Switch", "PC" },
            favoriteGameId = favGameId,
            favoriteFranchiseSlug = "chrono",
            favoriteFranchiseName = "Chrono",
            guiltyPleasureGameId = guiltyGameId
        });
        Assert.That(firstResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var firstProfile = await firstResp.Content.ReadFromJsonAsync<PlayerProfileDto>();
        Assert.That(firstProfile, Is.Not.Null);
        Assert.That(firstProfile!.OnboardingCompletedAtUtc, Is.Not.Null);
        Assert.That(firstProfile.UpdatedAtUtc, Is.Not.Null);
        Assert.That(firstProfile.Bio, Is.EqualTo("Curto JRPGs clássicos"));
        Assert.That(firstProfile.FavoritePlatform, Is.EqualTo("Xbox Series"));
        Assert.That(firstProfile.OwnedPlatforms, Is.EqualTo(["Xbox Series", "Switch", "PC"]));
        Assert.That(firstProfile.Favorites?.FavoriteGame?.Id, Is.EqualTo(favGameId));
        Assert.That(firstProfile.Favorites?.FavoriteFranchise?.Slug, Is.EqualTo("chrono"));
        Assert.That(firstProfile.Favorites?.FavoriteFranchise?.Name, Is.EqualTo("Chrono"));
        Assert.That(firstProfile.Favorites?.GuiltyPleasure?.Id, Is.EqualTo(guiltyGameId));

        await Task.Delay(25);

        var secondResp = await client.PostAsJsonAsync("/api/me/onboarding/complete", new { });
        Assert.That(secondResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var secondProfile = await secondResp.Content.ReadFromJsonAsync<PlayerProfileDto>();
        Assert.That(
            secondProfile!.OnboardingCompletedAtUtc,
            Is.EqualTo(firstProfile.OnboardingCompletedAtUtc).Within(TimeSpan.FromMilliseconds(1)));
    }

    [Test]
    public async Task CompleteOnboarding_WithEmptyJsonObject_AndCompletelyEmptyBody_SucceedsIdempotently()
    {
        var (client1, _) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "skip_empty@spearow.app", "skipempty");

        var emptyReq = new HttpRequestMessage(HttpMethod.Post, "/api/me/onboarding/complete");
        var emptyResp = await client1.SendAsync(emptyReq);
        Assert.That(emptyResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var p1 = await emptyResp.Content.ReadFromJsonAsync<PlayerProfileDto>();
        Assert.That(p1!.OnboardingCompletedAtUtc, Is.Not.Null);

        var (client2, _) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "skip_obj@spearow.app", "skipobj");
        var objResp = await client2.PostAsJsonAsync("/api/me/onboarding/complete", new { });
        Assert.That(objResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var p2 = await objResp.Content.ReadFromJsonAsync<PlayerProfileDto>();
        Assert.That(p2!.OnboardingCompletedAtUtc, Is.Not.Null);
    }

    [Test]
    public async Task CompleteOnboarding_RejectsNonExistentFavoriteOrGuiltyPleasureGameIds()
    {
        var (client, _) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "onb_invalid@spearow.app", "onbinvalid");

        var invalidFav = await client.PostAsJsonAsync("/api/me/onboarding/complete", new
        {
            favoriteGameId = Guid.CreateVersion7()
        });
        Assert.That(invalidFav.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var invalidGuilty = await client.PostAsJsonAsync("/api/me/onboarding/complete", new
        {
            guiltyPleasureGameId = Guid.CreateVersion7()
        });
        Assert.That(invalidGuilty.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }

    [Test]
    public async Task CompleteOnboarding_SyncsIgdbFavoriteAndGuiltyPleasureGames_AndReturnsThemInProfile()
    {
        var (client, _) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "onb_igdb_fav@spearow.app", "onbigdbfav");

        var completeResp = await client.PostAsJsonAsync("/api/me/onboarding/complete", new
        {
            bio = "Curto RPGs e guilty pleasures.",
            favoritePlatform = "PC",
            ownedPlatforms = new[] { "PC" },
            favoriteGame = new
            {
                igdbId = 99401,
                title = "Chrono Trigger",
                slug = "chrono-trigger",
                coverUrl = "https://images.igdb.com/igdb/image/upload/t_cover_big/ct.jpg",
                releaseYear = 1995,
                genres = new[] { "RPG" },
                officialPlatforms = new[] { "PC" }
            },
            guiltyPleasureGame = new
            {
                igdbId = 99402,
                title = "Sonic 06",
                slug = "sonic-06",
                releaseYear = 2006,
                genres = new[] { "Platform" },
                officialPlatforms = new[] { "Xbox" }
            }
        });

        Assert.That(completeResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var completed = await completeResp.Content.ReadFromJsonAsync<PlayerProfileDto>();
        Assert.That(completed, Is.Not.Null);
        Assert.That(completed!.Favorites?.FavoriteGame?.Title, Is.EqualTo("Chrono Trigger"));
        Assert.That(completed.Favorites?.GuiltyPleasure?.Title, Is.EqualTo("Sonic 06"));

        var fetched = await client.GetFromJsonAsync<PlayerProfileDto>("/api/profile");
        Assert.That(fetched, Is.Not.Null);
        Assert.That(fetched!.Favorites?.FavoriteGame?.Id, Is.EqualTo(completed.Favorites!.FavoriteGame!.Id));
        Assert.That(fetched.Favorites?.GuiltyPleasure?.Id, Is.EqualTo(completed.Favorites!.GuiltyPleasure!.Id));
    }

    [Test]
    public async Task Profile_ReturnsTotalGamesCountAcrossAllStatuses_AndLastSessionAtUtc()
    {
        var (client, auth) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "metrics@spearow.app", "metricsuser");

        var session1At = new DateTimeOffset(2026, 12, 10, 18, 0, 0, TimeSpan.Zero);
        var session2At = new DateTimeOffset(2026, 12, 15, 21, 30, 0, TimeSpan.Zero);

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var games = new[]
            {
                Game.Create(99201, "G1", "g1", null, 2020),
                Game.Create(99202, "G2", "g2", null, 2021),
                Game.Create(99203, "G3", "g3", null, 2022),
                Game.Create(99204, "G4", "g4", null, 2023),
                Game.Create(99205, "G5", "g5", null, 2024),
            };
            db.Games.AddRange(games);

            var now = DateTimeOffset.UtcNow;
            db.UserGames.AddRange(
                UserGame.Create(auth.PlayerId, games[0].Id, now, GameStatus.WantToPlay, "PC"),
                UserGame.Create(auth.PlayerId, games[1].Id, now, GameStatus.Playing, "PC"),
                UserGame.Create(auth.PlayerId, games[2].Id, now, GameStatus.Paused, "Switch"),
                UserGame.Create(auth.PlayerId, games[3].Id, now, GameStatus.Completed, "PS5"),
                UserGame.Create(auth.PlayerId, games[4].Id, now, GameStatus.Paused, "PC"));

            db.GameSessions.AddRange(
                GameSession.Create(auth.PlayerId, games[1].Id, 60, session1At, "Sessão antiga"),
                GameSession.Create(auth.PlayerId, games[3].Id, 90, session2At, "Sessão recente"));
            await db.SaveChangesAsync();
        }

        var profile = await client.GetFromJsonAsync<PlayerProfileDto>("/api/profile");
        Assert.That(profile, Is.Not.Null);
        Assert.That(profile!.TotalGamesCount, Is.EqualTo(5));
        Assert.That(profile.LastSessionAtUtc, Is.EqualTo(session2At));
    }

    [TestCase(false, "turista")]
    [TestCase(true, null)]
    public async Task Profile_Turista_CountsOnlySessionsOfTheRunBeingPlayed(bool replayOneGame, string? expectedCode)
    {
        var (client, auth) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "tourist@spearow.app", "touristuser");

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var now = DateTimeOffset.UtcNow;
            for (var i = 0; i < 3; i++)
            {
                var game = Game.Create(99401 + i, $"T{i}", $"t{i}", null, 2020);
                var replay = replayOneGame && i == 0;
                var userGame = UserGame.Create(auth.PlayerId, game.Id, now, replay ? GameStatus.Completed : GameStatus.Playing, "PC");
                var sessionRunId = userGame.GetActiveRun()?.Id;
                if (replay)
                {
                    userGame.AddRun("PC", GameStatus.Playing, null, null, now);
                }

                db.Games.Add(game);
                db.UserGames.Add(userGame);
                db.GameSessions.Add(GameSession.Create(auth.PlayerId, game.Id, 60, now.AddDays(-60), null, sessionRunId));
            }

            await db.SaveChangesAsync();
        }

        var profile = await client.GetFromJsonAsync<PlayerProfileDto>("/api/profile");

        Assert.That(profile!.Archetypes?.Primary?.Code, Is.EqualTo(expectedCode));
    }

    [Test]
    public async Task PublicProfile_DoesNotLeakPrivateFields_AndReturns404ForPrivateOrNonExistentUsers()
    {
        var (authClient, auth) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "pub_priv@spearow.app", "pubpriv");

        var sessionAt = new DateTimeOffset(2026, 12, 19, 14, 0, 0, TimeSpan.Zero);
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var g = Game.Create(99301, "Public Game", "public-game", null, 2021);
            db.Games.Add(g);
            db.UserGames.Add(UserGame.Create(auth.PlayerId, g.Id, sessionAt, GameStatus.Playing, "PC"));
            db.GameSessions.Add(GameSession.Create(auth.PlayerId, g.Id, 45, sessionAt, "Nota"));
            await db.SaveChangesAsync();
        }

        var anonClient = _factory.CreateClient();
        var publicResp = await anonClient.GetAsync("/api/profiles/pubpriv");
        Assert.That(publicResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var rawJson = await publicResp.Content.ReadAsStringAsync();
        using (var doc = JsonDocument.Parse(rawJson))
        {
            var root = doc.RootElement;
            Assert.That(root.TryGetProperty("email", out _), Is.False);
            Assert.That(root.TryGetProperty("emailConfirmed", out _), Is.False);
            Assert.That(root.TryGetProperty("passwordHash", out _), Is.False);
            Assert.That(root.TryGetProperty("lastLoginAtUtc", out _), Is.False);
            Assert.That(root.TryGetProperty("onboardingCompletedAtUtc", out _), Is.False);
            Assert.That(root.TryGetProperty("updatedAtUtc", out _), Is.False);
            Assert.That(root.TryGetProperty("isProfilePublic", out _), Is.False);

            Assert.That(root.GetProperty("username").GetString(), Is.EqualTo("pubpriv"));
            Assert.That(root.GetProperty("totalGamesCount").GetInt32(), Is.EqualTo(1));
        }

        var makePrivate = await authClient.PutAsJsonAsync("/api/account/privacy",
            new UpdatePrivacyRequest(false, true, true, true, FriendListVisibility.Friends));
        Assert.That(makePrivate.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        var privateResp = await anonClient.GetAsync("/api/profiles/pubpriv");
        var missingResp = await anonClient.GetAsync("/api/profiles/usuario_que_nao_existe");
        Assert.That(privateResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var hidden = (await privateResp.Content.ReadFromJsonAsync<PublicProfileDto>())!;
        Assert.That(hidden.IsPrivate, Is.True);
        Assert.That(hidden.TotalGamesCount, Is.EqualTo(1));
        Assert.That(
            new object?[] { hidden.Archetypes, hidden.Favorites, hidden.Progression, hidden.PlayingNow, hidden.TelemetrySummary, hidden.TimelineByYear },
            Is.All.Null);
        Assert.That((await anonClient.GetAsync("/api/profiles/pubpriv/shelf")).StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
        Assert.That((await anonClient.GetAsync("/api/profiles/pubpriv/sessions")).StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
        Assert.That((await anonClient.GetAsync("/api/profiles/pubpriv/friends")).StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
        Assert.That(missingResp.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    [Test]
    public async Task CompleteOnboarding_SavesFavoritesAndWantToPlay_WishlistIsPublic_AndPlayingOnlyForFriends()
    {
        var (targetClient, targetAuth) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "lucas_onb@spearow.app", "lucas.onb");
        var (friendClient, friendAuth) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "friend_onb@spearow.app", "friend.onb");
        var (strangerClient, _) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "stranger_onb@spearow.app", "stranger.onb");

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var now = DateTimeOffset.UtcNow;
            var friendGame = Game.Create(99500, "Jogo Do Viewer", "jogo-do-viewer", null, 2020);
            db.Games.Add(friendGame);

            var friendUser = await db.Users.FirstAsync(u => u.Id == friendAuth.PlayerId);
            friendUser.UpdateShowcase(friendGame.Id, "viewer-saga", "Viewer Saga", friendGame.Id, now);

            var friendship = Friendship.CreatePending(friendAuth.PlayerId, targetAuth.PlayerId, now);
            friendship.Accept(targetAuth.PlayerId, now);
            db.Friendships.Add(friendship);
            await db.SaveChangesAsync();
        }

        var completeResp = await targetClient.PostAsJsonAsync("/api/me/onboarding/complete", new
        {
            bio = "Focado em campanhas",
            favoritePlatform = "PC",
            ownedPlatforms = new[] { "PC", "Switch" },
            favoriteFranchiseSlug = "resident-evil",
            favoriteFranchiseName = "Resident Evil",
            favoriteGame = new
            {
                igdbId = 99501,
                title = "Resident Evil 4",
                slug = "resident-evil-4",
                releaseYear = 2005,
                genres = new[] { "Survival Horror" },
                officialPlatforms = new[] { "PC", "PS2" }
            },
            guiltyPleasureGame = new
            {
                igdbId = 99502,
                title = "Resident Evil 6",
                slug = "resident-evil-6",
                releaseYear = 2012,
                genres = new[] { "Action" },
                officialPlatforms = new[] { "PC" }
            },
            playingNowGame = new
            {
                igdbId = 99503,
                title = "Pokémon FireRed Version",
                slug = "pokemon-firered-version",
                releaseYear = 2004,
                genres = new[] { "RPG" },
                officialPlatforms = new[] { "PC" },
                platform = "PC"
            },
            wantToPlayGames = new[]
            {
                new
                {
                    igdbId = 99504,
                    title = "Hollow Knight",
                    slug = "hollow-knight",
                    releaseYear = 2017,
                    genres = new[] { "Metroidvania" },
                    officialPlatforms = new[] { "PC", "Switch" },
                    platform = "PC"
                },
                new
                {
                    igdbId = 99505,
                    title = "Chrono Trigger",
                    slug = "chrono-trigger",
                    releaseYear = 1995,
                    genres = new[] { "RPG" },
                    officialPlatforms = new[] { "PC" },
                    platform = "PC"
                }
            }
        });
        Assert.That(completeResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        foreach (var viewerClient in new[] { friendClient, strangerClient })
        {
            var publicProfile = await viewerClient.GetFromJsonAsync<PublicProfileDto>("/api/profiles/lucas.onb");
            Assert.That(publicProfile, Is.Not.Null);
            Assert.That(publicProfile!.Favorites?.FavoriteGame?.Title, Is.EqualTo("Resident Evil 4"));
            Assert.That(publicProfile.Favorites?.FavoriteFranchise?.Slug, Is.EqualTo("resident-evil"));
            Assert.That(publicProfile.Favorites?.FavoriteFranchise?.Name, Is.EqualTo("Resident Evil"));
            Assert.That(publicProfile.Favorites?.GuiltyPleasure?.Title, Is.EqualTo("Resident Evil 6"));
        }

        var friendShelfResp = await friendClient.GetAsync("/api/profiles/lucas.onb/shelf");
        Assert.That(friendShelfResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var friendShelf = await friendShelfResp.Content.ReadFromJsonAsync<GetMyShelf.Response>();
        Assert.That(friendShelf, Is.Not.Null);
        Assert.That(friendShelf!.Items.Count, Is.EqualTo(3));

        var wantToPlayTitles = friendShelf.Items
            .Where(item => item.Status == GameStatus.WantToPlay)
            .Select(item => item.Title)
            .ToList();
        Assert.That(wantToPlayTitles, Is.EquivalentTo(["Hollow Knight", "Chrono Trigger"]));
        Assert.That(
            friendShelf.Items.Count(item => item.Status == GameStatus.Playing && item.Title == "Pokémon FireRed Version"),
            Is.EqualTo(1));

        var strangerShelf = await strangerClient.GetFromJsonAsync<GetMyShelf.Response>("/api/profiles/lucas.onb/shelf");
        Assert.That(strangerShelf!.Items.Select(i => i.Title), Is.EquivalentTo(["Hollow Knight", "Chrono Trigger"]));
    }

    [Test]
    public async Task CompleteOnboarding_DeduplicatesWantToPlay_WhenGameAlreadyOnShelf_AndReturnsEmptyShelfForAcceptedFriend()
    {
        var (targetClient, targetAuth) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "dedup_onb@spearow.app", "dedup.onb");
        var (friendClient, friendAuth) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "dedup_friend@spearow.app", "dedup.friend");
        var (emptyTargetClient, emptyTargetAuth) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "empty_onb@spearow.app", "empty.onb");

        Guid existingGameId;
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var now = DateTimeOffset.UtcNow;

            var existingGame = Game.Create(99601, "Elden Ring", "elden-ring-dedup", null, 2022);
            db.Games.Add(existingGame);
            db.UserGames.Add(UserGame.Create(targetAuth.PlayerId, existingGame.Id, now, GameStatus.Playing, "PC"));

            var f1 = Friendship.CreatePending(friendAuth.PlayerId, targetAuth.PlayerId, now);
            f1.Accept(targetAuth.PlayerId, now);
            var f2 = Friendship.CreatePending(friendAuth.PlayerId, emptyTargetAuth.PlayerId, now);
            f2.Accept(emptyTargetAuth.PlayerId, now);
            db.Friendships.AddRange(f1, f2);
            await db.SaveChangesAsync();
            existingGameId = existingGame.Id;
        }

        var resp = await targetClient.PostAsJsonAsync("/api/me/onboarding/complete", new
        {
            wantToPlayGameIds = new[] { existingGameId, existingGameId },
            wantToPlayGames = new[]
            {
                new
                {
                    igdbId = 99601,
                    title = "Elden Ring",
                    slug = "elden-ring-dedup",
                    releaseYear = 2022
                },
                new
                {
                    igdbId = 99602,
                    title = "Celeste",
                    slug = "celeste-dedup",
                    releaseYear = 2018
                },
                new
                {
                    igdbId = 99602,
                    title = "Celeste",
                    slug = "celeste-dedup",
                    releaseYear = 2018
                }
            }
        });
        Assert.That(resp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var shelfResp = await friendClient.GetFromJsonAsync<GetMyShelf.Response>("/api/profiles/dedup.onb/shelf");
        Assert.That(shelfResp, Is.Not.Null);
        Assert.That(shelfResp!.Items.Count, Is.EqualTo(2));
        Assert.That(shelfResp.Items.Count(i => i.Title == "Elden Ring" && i.Status == GameStatus.Playing), Is.EqualTo(1));
        Assert.That(shelfResp.Items.Count(i => i.Title == "Celeste" && i.Status == GameStatus.WantToPlay), Is.EqualTo(1));

        var emptyCompleteResp = await emptyTargetClient.PostAsJsonAsync("/api/me/onboarding/complete", new { });
        Assert.That(emptyCompleteResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var emptyShelfResp = await friendClient.GetAsync("/api/profiles/empty.onb/shelf");
        Assert.That(emptyShelfResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var emptyShelf = await emptyShelfResp.Content.ReadFromJsonAsync<GetMyShelf.Response>();
        Assert.That(emptyShelf, Is.Not.Null);
        Assert.That(emptyShelf!.Items, Is.Empty);
    }

    [Test]
    public async Task CompleteOnboarding_WantToPlayGame_CanBeCompletedViaPostShelfCompleteEndpoint()
    {
        var (targetClient, _) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "onb_complete@spearow.app", "onb.complete");
        var (otherClient, _) = await _factory.RegisterConfirmAndLoginAsync(_emailSender, "onb_other@spearow.app", "onb.other");

        var onboardingResp = await targetClient.PostAsJsonAsync("/api/me/onboarding/complete", new
        {
            favoritePlatform = "PS5",
            wantToPlayGames = new[]
            {
                new
                {
                    igdbId = 99701,
                    title = "Furry Furries",
                    slug = "furry-furries",
                    releaseYear = 2023,
                    officialPlatforms = new[] { "PC", "PS5" },
                    platform = "PS5"
                },
                new
                {
                    igdbId = 99702,
                    title = "Celeste",
                    slug = "celeste-onb-complete",
                    releaseYear = 2018,
                    officialPlatforms = new[] { "PC", "Switch" },
                    platform = "PS5"
                }
            }
        });
        Assert.That(onboardingResp.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var initialShelf = await targetClient.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        Assert.That(initialShelf, Is.Not.Null);

        var item1 = initialShelf!.Items.Single(i => i.IgdbId == 99701);
        var item2 = initialShelf.Items.Single(i => i.IgdbId == 99702);
        Assert.That(item1.Status, Is.EqualTo(GameStatus.WantToPlay));
        Assert.That(item2.Status, Is.EqualTo(GameStatus.WantToPlay));
        Assert.That(item1.UserGameId, Is.Not.Null);
        Assert.That(item2.UserGameId, Is.Not.Null);

        var completeResp1 = await targetClient.PostAsJsonAsync($"/api/shelf/{item1.GameId}/complete", new
        {
            completed100Percent = false,
            completionYear = 2026,
            platform = "PS5"
        });
        Assert.That(completeResp1.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var completed1 = await completeResp1.Content.ReadFromJsonAsync<UpdateShelfStatus.Response>();
        Assert.That(completed1, Is.Not.Null);
        Assert.That(completed1!.Status, Is.EqualTo(GameStatus.Completed));
        Assert.That(completed1.GameId, Is.EqualTo(item1.GameId));
        Assert.That(completed1.CompletionYear, Is.EqualTo(2026));
        Assert.That(completed1.CompletionTier, Is.EqualTo(CompletionTier.MainStory));
        Assert.That(completed1.Platform, Is.EqualTo("PS5"));
        Assert.That(completed1.PlayedPlatform, Is.EqualTo("PS5"));

        var updatedShelf = await targetClient.GetFromJsonAsync<GetMyShelf.Response>("/api/shelf");
        Assert.That(updatedShelf, Is.Not.Null);
        var updatedItem1 = updatedShelf!.Items.Single(i => i.GameId == item1.GameId);
        Assert.That(updatedItem1.Status, Is.EqualTo(GameStatus.Completed));
        Assert.That(updatedItem1.CompletionYear, Is.EqualTo(2026));
        Assert.That(updatedItem1.CompletionTier, Is.EqualTo(CompletionTier.MainStory));
        Assert.That(updatedItem1.Runs, Is.Not.Null.And.Not.Empty);
        var completedRun1 = updatedItem1.Runs!.Single();
        Assert.That(completedRun1.Status, Is.EqualTo(GameStatus.Completed));
        Assert.That(completedRun1.CompletedYear, Is.EqualTo(2026));
        Assert.That(completedRun1.CompletedAtUtc, Is.Not.Null);
        Assert.That(completedRun1.CompletionTier, Is.EqualTo(CompletionTier.MainStory));

        var completeResp2 = await targetClient.PostAsJsonAsync($"/api/shelf/{item2.UserGameId}/complete", new
        {
            completed100Percent = true,
            completionYear = 2026,
            platform = "PC"
        });
        Assert.That(completeResp2.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var completed2 = await completeResp2.Content.ReadFromJsonAsync<UpdateShelfStatus.Response>();
        Assert.That(completed2, Is.Not.Null);
        Assert.That(completed2!.Status, Is.EqualTo(GameStatus.Completed));
        Assert.That(completed2.CompletionTier, Is.EqualTo(CompletionTier.Platinum));
        Assert.That(completed2.Platform, Is.EqualTo("PC"));

        var otherUserResp = await otherClient.PostAsJsonAsync($"/api/shelf/{item1.GameId}/complete", new
        {
            completed100Percent = false,
            completionYear = 2026,
            platform = "PS5"
        });
        Assert.That(otherUserResp.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }
}
