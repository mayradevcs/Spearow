using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public class SqliteSchemaAndMigrationsTests
{
    private SqliteConnection _connection = null!;
    private AppDbContext _db = null!;

    [SetUp]
    public async Task SetUp()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        await _connection.OpenAsync();

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite(_connection)
            .Options;

        _db = new AppDbContext(options);
        await _db.Database.MigrateAsync();
        await _db.InitializeSqlitePragmasAsync();
    }

    [TearDown]
    public async Task TearDown()
    {
        await _db.DisposeAsync();
        await _connection.DisposeAsync();
    }

    [Test]
    public async Task InitializeSqlitePragmas_EnablesForeignKeys()
    {
        await using var cmd = _connection.CreateCommand();
        cmd.CommandText = "PRAGMA foreign_keys;";
        var result = Convert.ToInt32(await cmd.ExecuteScalarAsync());

        Assert.That(result, Is.EqualTo(1));
    }

    [Test]
    public async Task Migrations_RemoveAvatarColorFromUsersTable()
    {
        await using var cmd = _connection.CreateCommand();
        cmd.CommandText = "SELECT COUNT(*) FROM pragma_table_info('Users') WHERE name = 'AvatarColor';";
        var result = Convert.ToInt32(await cmd.ExecuteScalarAsync());

        Assert.That(result, Is.Zero);
    }

    [Test]
    public async Task GameSessions_OrderByDescendingAndCursorPagination_WorkNativelyInSqlite()
    {
        var user = User.Create("Mayra", "mayra_cursor", "mayra.cursor@spearow.app");
        var game = Game.Create(9001, "Hollow Knight", "hollow-knight", null, 2017);
        _db.Users.Add(user);
        _db.Games.Add(game);

        var t1 = new DateTimeOffset(2026, 12, 1, 10, 0, 0, TimeSpan.Zero);
        var t2 = new DateTimeOffset(2026, 12, 2, 10, 0, 0, TimeSpan.FromHours(-3));
        var t3 = new DateTimeOffset(2026, 12, 3, 15, 0, 0, TimeSpan.Zero);
        var t4 = new DateTimeOffset(2026, 12, 4, 20, 0, 0, TimeSpan.FromHours(2));

        _db.GameSessions.AddRange(
            GameSession.Create(user.Id, game.Id, 30, t1, "Sessão 1"),
            GameSession.Create(user.Id, game.Id, 45, t2, "Sessão 2"),
            GameSession.Create(user.Id, game.Id, 60, t3, "Sessão 3"),
            GameSession.Create(user.Id, game.Id, 90, t4, "Sessão 4"));
        await _db.SaveChangesAsync();

        var page1 = await _db.GameSessions
            .AsNoTracking()
            .OrderByDescending(s => s.PlayedAt)
            .Take(2)
            .ToListAsync();

        Assert.That(page1.Select(s => s.CheckpointNote), Is.EqualTo(new[] { "Sessão 4", "Sessão 3" }));

        var cursor = page1[^1].PlayedAt;
        var page2 = await _db.GameSessions
            .AsNoTracking()
            .Where(s => s.PlayedAt < cursor)
            .OrderByDescending(s => s.PlayedAt)
            .Take(2)
            .ToListAsync();

        Assert.That(page2.Select(s => s.CheckpointNote), Is.EqualTo(new[] { "Sessão 2", "Sessão 1" }));
    }

    [Test]
    public async Task CheckConstraints_RejectInvalidDurationAndSelfFriendship()
    {
        var user = User.Create("Lucas", "lucas_check", "lucas.check@spearow.app");
        var game = Game.Create(9002, "Elden Ring", "elden-ring", null, 2022);
        _db.Users.Add(user);
        _db.Games.Add(game);
        await _db.SaveChangesAsync();

        var invalidLow = await Assert.ThrowsAsync<SqliteException>(async () =>
            await _db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO GameSessions (Id, UserId, GameId, DurationMinutes, PlayedAt, CheckpointNote)
                VALUES ({Guid.CreateVersion7()}, {user.Id}, {game.Id}, {10}, {0L}, {"Inválido"});
                """));
        Assert.That(invalidLow!.SqliteErrorCode, Is.EqualTo(19));

        var invalidHigh = await Assert.ThrowsAsync<SqliteException>(async () =>
            await _db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO GameSessions (Id, UserId, GameId, DurationMinutes, PlayedAt, CheckpointNote)
                VALUES ({Guid.CreateVersion7()}, {user.Id}, {game.Id}, {1441}, {0L}, {"Inválido"});
                """));
        Assert.That(invalidHigh!.SqliteErrorCode, Is.EqualTo(19));

        var selfFriend = await Assert.ThrowsAsync<SqliteException>(async () =>
            await _db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO Friendships (Id, RequesterId, AddresseeId)
                VALUES ({Guid.CreateVersion7()}, {user.Id}, {user.Id});
                """));
        Assert.That(selfFriend!.SqliteErrorCode, Is.EqualTo(19));
    }

    [Test]
    public async Task UniqueConstraints_RejectDuplicatesAcrossCoreTables()
    {
        var u1 = User.Create("Ana", "ana_unique", "ana@spearow.app");
        var u2 = User.Create("Bia", "bia_unique", "bia@spearow.app");
        var g1 = Game.Create(9003, "Chrono Trigger", "chrono-trigger", null, 1995);
        _db.Users.AddRange(u1, u2);
        _db.Games.Add(g1);
        await _db.SaveChangesAsync();

        // Duplicate NormalizedUsername
        _db.Users.Add(User.Create("Ana 2", "ANA_UNIQUE", "ana2@spearow.app"));
        await Assert.ThrowsAsync<DbUpdateException>(async () => await _db.SaveChangesAsync());
        _db.ChangeTracker.Clear();

        // Duplicate NormalizedEmail
        _db.Users.Add(User.Create("Ana 3", "ana3", "ANA@spearow.app"));
        await Assert.ThrowsAsync<DbUpdateException>(async () => await _db.SaveChangesAsync());
        _db.ChangeTracker.Clear();

        // Duplicate IgdbId
        _db.Games.Add(Game.Create(9003, "Chrono Trigger 2", "chrono-trigger-2", null, 1995));
        await Assert.ThrowsAsync<DbUpdateException>(async () => await _db.SaveChangesAsync());
        _db.ChangeTracker.Clear();

        // Duplicate UserGame (UserId, GameId)
        _db.UserGames.Add(UserGame.CreateInWantToPlay(u1.Id, g1.Id, DateTimeOffset.UtcNow));
        await _db.SaveChangesAsync();
        _db.UserGames.Add(UserGame.CreateInWantToPlay(u1.Id, g1.Id, DateTimeOffset.UtcNow));
        await Assert.ThrowsAsync<DbUpdateException>(async () => await _db.SaveChangesAsync());
        _db.ChangeTracker.Clear();

        // Duplicate Friendship (RequesterId, AddresseeId)
        _db.Friendships.Add(Friendship.Create(u1.Id, u2.Id));
        await _db.SaveChangesAsync();
        _db.Friendships.Add(Friendship.Create(u1.Id, u2.Id));
        await Assert.ThrowsAsync<DbUpdateException>(async () => await _db.SaveChangesAsync());
        _db.ChangeTracker.Clear();

        // Duplicate CampaignRun (UserGameId, Platform) case-insensitive
        var ug = await _db.UserGames.FirstAsync(x => x.UserId == u1.Id && x.GameId == g1.Id);
        _db.CampaignRuns.Add(CampaignRun.Create(ug.Id, "PS2", GameStatus.Completed, CompletionTier.MainStory, 2011, false, DateTimeOffset.UtcNow));
        await _db.SaveChangesAsync();
        _db.CampaignRuns.Add(CampaignRun.Create(ug.Id, "ps2", GameStatus.Playing, CompletionTier.None, null, true, DateTimeOffset.UtcNow));
        await Assert.ThrowsAsync<DbUpdateException>(async () => await _db.SaveChangesAsync());
    }

    [Test]
    public async Task Migration_AddCampaignRunsAndReplayHistory_BackfillsExistingUserGamesAndSessions()
    {
        await using var legacyConn = new SqliteConnection("DataSource=:memory:");
        await legacyConn.OpenAsync();

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite(legacyConn)
            .Options;

        await using var legacyDb = new AppDbContext(options);
        var migrator = legacyDb.GetService<IMigrator>();
        await migrator.MigrateAsync("20261215120000_AddUserAccountTimestamps");

        var userId = Guid.CreateVersion7();
        var game1Id = Guid.CreateVersion7();
        var game2Id = Guid.CreateVersion7();
        var ug1Id = Guid.CreateVersion7();
        var ug2Id = Guid.CreateVersion7();
        var sessionId = Guid.CreateVersion7();
        var updatedAtTicks = new DateTimeOffset(2026, 12, 10, 15, 0, 0, TimeSpan.Zero).ToFileTime();

        await legacyDb.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO Users (Id, DisplayName, Username, NormalizedUsername, Email, NormalizedEmail, PasswordHash, EmailConfirmed, Bio, FavoritePlatform, AvatarColor, IsPublicProfile)
            VALUES ({userId}, {"Mayra"}, {"mayra_mig"}, {"MAYRA_MIG"}, {"mayra.mig@spearow.app"}, {"MAYRA.MIG@SPEAROW.APP"}, {""}, {1}, {"Bio"}, {"PC"}, {0}, {1});
            """);

        await legacyDb.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO Games (Id, IgdbId, Title, Slug, CoverUrl, ReleaseYear, Genres, OfficialPlatforms, Themes, GameModes, HasSinglePlayerCampaign)
            VALUES ({game1Id}, {551}, {"God of War"}, {"god-of-war"}, {""}, {2005}, {"[]"}, {"[]"}, {"[]"}, {"[]"}, {1});
            """);

        await legacyDb.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO Games (Id, IgdbId, Title, Slug, CoverUrl, ReleaseYear, Genres, OfficialPlatforms, Themes, GameModes, HasSinglePlayerCampaign)
            VALUES ({game2Id}, {119133}, {"Elden Ring"}, {"elden-ring"}, {""}, {2022}, {"[]"}, {"[]"}, {"[]"}, {"[]"}, {1});
            """);

        await legacyDb.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO UserGames (Id, UserId, GameId, Status, Platform, PlayedPlatform, CompletionYear, UpdatedAt)
            VALUES ({ug1Id}, {userId}, {game1Id}, {2}, {"PS4"}, {"PS4"}, {2019}, {updatedAtTicks});
            """);

        await legacyDb.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO UserGames (Id, UserId, GameId, Status, Platform, PlayedPlatform, CompletionYear, UpdatedAt)
            VALUES ({ug2Id}, {userId}, {game2Id}, {0}, {"PC"}, {null}, {null}, {updatedAtTicks});
            """);

        await legacyDb.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO GameSessions (Id, UserId, GameId, DurationMinutes, PlayedAt, CheckpointNote)
            VALUES ({sessionId}, {userId}, {game1Id}, {60}, {updatedAtTicks}, {"Sessão legada"});
            """);

        await migrator.MigrateAsync();

        var run1 = await legacyDb.CampaignRuns.AsNoTracking().SingleAsync(r => r.UserGameId == ug1Id);
        Assert.That(run1.Platform, Is.EqualTo("PS4"));
        Assert.That(run1.Status, Is.EqualTo(GameStatus.Completed));
        Assert.That(run1.CompletionTier, Is.EqualTo(CompletionTier.MainStory));
        Assert.That(run1.CompletedYear, Is.EqualTo(2019));
        Assert.That(run1.IsReplay, Is.False);

        var run2 = await legacyDb.CampaignRuns.AsNoTracking().SingleAsync(r => r.UserGameId == ug2Id);
        Assert.That(run2.Platform, Is.EqualTo("PC"));
        Assert.That(run2.Status, Is.EqualTo(GameStatus.WantToPlay));
        Assert.That(run2.CompletionTier, Is.EqualTo(CompletionTier.None));
        Assert.That(run2.CompletedYear, Is.Null);
        Assert.That(run2.IsReplay, Is.False);

        var migratedSession = await legacyDb.GameSessions.AsNoTracking().SingleAsync(s => s.Id == sessionId);
        Assert.That(migratedSession.CampaignRunId, Is.EqualTo(run1.Id));

        var futureDate = new DateTimeOffset(2027, 6, 15, 0, 0, 0, TimeSpan.Zero);
        var futureGame = Game.Create(9991, "Future Title", "future-title", null, 2027, firstReleaseDate: futureDate);
        legacyDb.Games.Add(futureGame);
        await legacyDb.SaveChangesAsync();

        var persistedFuture = await legacyDb.Games.AsNoTracking().SingleAsync(g => g.Id == futureGame.Id);
        Assert.That(persistedFuture.FirstReleaseDate, Is.EqualTo(futureDate));
    }
}
