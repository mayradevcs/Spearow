using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using NUnit.Framework;

namespace Domain.Tests;

[TestFixture]
public class UserGameAndSessionDomainTests
{
    [Test]
    public void UserGame_CreateInWantToPlay_StartsInWantToPlay_WithUuidV7()
    {
        var userId = Guid.CreateVersion7();
        var gameId = Guid.CreateVersion7();
        var now = new DateTimeOffset(2026, 12, 10, 20, 0, 0, TimeSpan.Zero);

        var userGame = UserGame.CreateInWantToPlay(userId, gameId, now);

        Assert.That(userGame.Id.Version, Is.EqualTo(7));
        Assert.That(userGame.UserId, Is.EqualTo(userId));
        Assert.That(userGame.GameId, Is.EqualTo(gameId));
        Assert.That(userGame.Status, Is.EqualTo(GameStatus.WantToPlay));
        Assert.That(userGame.LastCheckpointNote, Is.Null);
        Assert.That(userGame.UpdatedAt, Is.EqualTo(now));
    }

    [Test]
    public void UserGame_CreateInWantToPlay_RejectsEmptyIds()
    {
        var validId = Guid.CreateVersion7();
        var now = DateTimeOffset.UtcNow;

        Assert.Throws<DomainException>(() => UserGame.CreateInWantToPlay(Guid.Empty, validId, now));
        Assert.Throws<DomainException>(() => UserGame.CreateInWantToPlay(validId, Guid.Empty, now));
    }

    [Test]
    public void UserGame_OnSessionRecorded_PromotesWantToPlayToPlaying_AndUpdatesCheckpointNote()
    {
        var createdAt = new DateTimeOffset(2026, 12, 10, 18, 0, 0, TimeSpan.Zero);
        var playedAt = new DateTimeOffset(2026, 12, 10, 20, 30, 0, TimeSpan.Zero);
        var userGame = UserGame.CreateInWantToPlay(Guid.CreateVersion7(), Guid.CreateVersion7(), createdAt);

        userGame.OnSessionRecorded("  Cheguei no hospital e peguei a chave  ", playedAt);

        Assert.That(userGame.Status, Is.EqualTo(GameStatus.Playing));
        Assert.That(userGame.LastCheckpointNote, Is.EqualTo("Cheguei no hospital e peguei a chave"));
        Assert.That(userGame.UpdatedAt, Is.EqualTo(playedAt));
    }

    [Test]
    public void UserGame_OnSessionRecorded_PreservesLastCheckpointNote_WhenNoteIsEmpty()
    {
        var t1 = new DateTimeOffset(2026, 12, 10, 18, 0, 0, TimeSpan.Zero);
        var t2 = new DateTimeOffset(2026, 12, 10, 20, 0, 0, TimeSpan.Zero);
        var userGame = UserGame.CreateInWantToPlay(Guid.CreateVersion7(), Guid.CreateVersion7(), t1);

        userGame.OnSessionRecorded("Primeiro save", t1);
        userGame.OnSessionRecorded("   ", t2);

        Assert.That(userGame.Status, Is.EqualTo(GameStatus.Playing));
        Assert.That(userGame.LastCheckpointNote, Is.EqualTo("Primeiro save"));
        Assert.That(userGame.UpdatedAt, Is.EqualTo(t2));
    }

    [Test]
    public void UserGame_OnSessionRecorded_NeverDemotesCompleted()
    {
        var t1 = new DateTimeOffset(2026, 12, 10, 18, 0, 0, TimeSpan.Zero);
        var t2 = new DateTimeOffset(2026, 12, 10, 21, 0, 0, TimeSpan.Zero);
        var userGame = UserGame.CreateInWantToPlay(Guid.CreateVersion7(), Guid.CreateVersion7(), t1);
        userGame.ChangeStatus(GameStatus.Completed, t1);

        userGame.OnSessionRecorded("Replay no modo difícil", t2);

        Assert.That(userGame.Status, Is.EqualTo(GameStatus.Completed));
        Assert.That(userGame.LastCheckpointNote, Is.EqualTo("Replay no modo difícil"));
        Assert.That(userGame.UpdatedAt, Is.EqualTo(t2));
    }

    [Test]
    public void UserGame_OnSessionRecorded_RejectsCheckpointOver140Characters()
    {
        var userGame = UserGame.CreateInWantToPlay(Guid.CreateVersion7(), Guid.CreateVersion7(), DateTimeOffset.UtcNow);

        Assert.Throws<DomainException>(() =>
            userGame.OnSessionRecorded(new string('x', 141), DateTimeOffset.UtcNow));
    }

    [Test]
    public void UserGame_ChangeStatus_UpdatesStatusAndTimestamp_AndRejectsInvalidEnum()
    {
        var t1 = new DateTimeOffset(2026, 12, 10, 18, 0, 0, TimeSpan.Zero);
        var t2 = new DateTimeOffset(2026, 12, 10, 22, 0, 0, TimeSpan.Zero);
        var userGame = UserGame.CreateInWantToPlay(Guid.CreateVersion7(), Guid.CreateVersion7(), t1);

        userGame.ChangeStatus(GameStatus.Completed, t2);

        Assert.That(userGame.Status, Is.EqualTo(GameStatus.Completed));
        Assert.That(userGame.UpdatedAt, Is.EqualTo(t2));
        Assert.Throws<DomainException>(() => userGame.ChangeStatus((GameStatus)99, t2));
    }

    [Test]
    public void GameSession_Create_ValidatesBounds_TrimsNote_AndUsesUuidV7()
    {
        var userId = Guid.CreateVersion7();
        var gameId = Guid.CreateVersion7();
        var playedAt = new DateTimeOffset(2026, 12, 10, 21, 0, 0, TimeSpan.Zero);

        var minSession = GameSession.Create(userId, gameId, 15, playedAt, "  Save rápido  ");
        var maxSession = GameSession.Create(userId, gameId, 1440, playedAt, new string('a', 140));
        var blankNoteSession = GameSession.Create(userId, gameId, 60, playedAt, "   ");

        Assert.That(minSession.Id.Version, Is.EqualTo(7));
        Assert.That(minSession.DurationMinutes, Is.EqualTo(15));
        Assert.That(minSession.CheckpointNote, Is.EqualTo("Save rápido"));
        Assert.That(maxSession.DurationMinutes, Is.EqualTo(1440));
        Assert.That(maxSession.CheckpointNote!.Length, Is.EqualTo(140));
        Assert.That(blankNoteSession.CheckpointNote, Is.Null);
    }

    [Test]
    public void GameSession_Create_RejectsInvalidDuration_EmptyIds_OrNoteOver140Chars()
    {
        var userId = Guid.CreateVersion7();
        var gameId = Guid.CreateVersion7();
        var playedAt = DateTimeOffset.UtcNow;

        Assert.Throws<DomainException>(() => GameSession.Create(Guid.Empty, gameId, 30, playedAt));
        Assert.Throws<DomainException>(() => GameSession.Create(userId, Guid.Empty, 30, playedAt));
        Assert.Throws<DomainException>(() => GameSession.Create(userId, gameId, 14, playedAt));
        Assert.Throws<DomainException>(() => GameSession.Create(userId, gameId, 0, playedAt));
        Assert.Throws<DomainException>(() => GameSession.Create(userId, gameId, 1441, playedAt));
        Assert.Throws<DomainException>(() => GameSession.Create(userId, gameId, 60, playedAt, new string('a', 141)));
    }

    [Test]
    public void Game_CreateWithSlug_AndUserIsProfilePublicDefaultTrue()
    {
        var game = Game.Create(119133, "Elden Ring", "elden-ring", null, 2022);
        var user = User.Create("Mayra Silva", "@mayra", "mayra@spearow.app");

        Assert.That(game.Id.Version, Is.EqualTo(7));
        Assert.That(game.IgdbId, Is.EqualTo(119133));
        Assert.That(game.Slug, Is.EqualTo("elden-ring"));
        Assert.That(game.ReleaseYear, Is.EqualTo(2022));
        Assert.That(user.IsProfilePublic, Is.True);
    }
}
