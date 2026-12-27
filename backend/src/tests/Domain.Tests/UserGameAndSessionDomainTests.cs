using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using NUnit.Framework;

namespace Domain.Tests;

[TestFixture]
public class UserGameAndSessionDomainTests
{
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
        Assert.That(userGame.Status, Is.EqualTo(GameStatus.WantToPlay));

        userGame.OnSessionRecorded("  Cheguei no hospital e peguei a chave  ", playedAt, platform: "PC");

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

        userGame.OnSessionRecorded("Primeiro save", t1, platform: "PC");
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
        userGame.ChangeStatus(GameStatus.Completed, t1, platform: "PC");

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
            userGame.OnSessionRecorded(new string('x', 141), DateTimeOffset.UtcNow, platform: "PC"));
    }

    [Test]
    public void UserGame_ChangeStatus_UpdatesStatusAndTimestamp_AndRejectsInvalidEnum()
    {
        var t1 = new DateTimeOffset(2026, 12, 10, 18, 0, 0, TimeSpan.Zero);
        var t2 = new DateTimeOffset(2026, 12, 10, 22, 0, 0, TimeSpan.Zero);
        var userGame = UserGame.CreateInWantToPlay(Guid.CreateVersion7(), Guid.CreateVersion7(), t1);

        userGame.ChangeStatus(GameStatus.Completed, t2, platform: "PC");

        Assert.That(userGame.Status, Is.EqualTo(GameStatus.Completed));
        Assert.That(userGame.UpdatedAt, Is.EqualTo(t2));
        Assert.Throws<DomainException>(() => userGame.ChangeStatus((GameStatus)99, t2));
    }

    [Test]
    public void UserGame_Create_SupportsCompletedWithYearAndPlatform_AndValidatesCompletionYear()
    {
        var userId = Guid.CreateVersion7();
        var gameId = Guid.CreateVersion7();
        var now = new DateTimeOffset(2026, 12, 10, 20, 0, 0, TimeSpan.Zero);

        var completed = UserGame.Create(
            userId,
            gameId,
            now,
            GameStatus.Completed,
            platform: "PS5",
            completionYear: 2024,
            gameReleaseYear: 2022);

        Assert.That(completed.Status, Is.EqualTo(GameStatus.Completed));
        Assert.That(completed.Platform, Is.EqualTo("PS5"));
        Assert.That(completed.CompletionYear, Is.EqualTo(2024));

        var playingIgnoringYear = UserGame.Create(
            userId,
            gameId,
            now,
            GameStatus.Playing,
            platform: "PC",
            completionYear: 2024,
            gameReleaseYear: 2022);
        Assert.That(playingIgnoringYear.CompletionYear, Is.Null);

        Assert.Throws<DomainException>(() => UserGame.Create(
            userId,
            gameId,
            now,
            GameStatus.Completed,
            platform: "PC",
            completionYear: 2020,
            gameReleaseYear: 2022));

        Assert.Throws<DomainException>(() => UserGame.Create(
            userId,
            gameId,
            now,
            GameStatus.Completed,
            platform: "PC",
            completionYear: 2027,
            gameReleaseYear: 2022));
    }

    [Test]
    public void UserGame_ChangeStatus_HandlesCompletionYearPlatformAndPaused()
    {
        var t1 = new DateTimeOffset(2026, 12, 10, 18, 0, 0, TimeSpan.Zero);
        var t2 = new DateTimeOffset(2026, 12, 10, 22, 0, 0, TimeSpan.Zero);
        var userGame = UserGame.CreateInWantToPlay(Guid.CreateVersion7(), Guid.CreateVersion7(), t1);

        userGame.ChangeStatus(GameStatus.Completed, t2, completionYear: 2025, platform: "Switch", gameReleaseYear: 2017);
        Assert.That(userGame.Status, Is.EqualTo(GameStatus.Completed));
        Assert.That(userGame.CompletionYear, Is.EqualTo(2025));
        Assert.That(userGame.Platform, Is.EqualTo("Switch"));

        userGame.ChangeStatus(GameStatus.Completed, t2, completionYear: 2026, platform: "Emulador", gameReleaseYear: 2017);
        Assert.That(userGame.CompletionYear, Is.EqualTo(2026));
        Assert.That(userGame.Platform, Is.EqualTo("Emulador"));

        userGame.ChangeStatus(GameStatus.Playing, t2);
        Assert.That(userGame.Status, Is.EqualTo(GameStatus.Playing));
        Assert.That(userGame.CompletionYear, Is.Null);

        userGame.ChangeStatus(GameStatus.Paused, t2);
        Assert.That(userGame.Status, Is.EqualTo(GameStatus.Paused));
        Assert.That(userGame.CompletionYear, Is.Null);
    }

    [Test]
    public void UserGame_Paused_SavesFarewellCheckpoint_PreservesPreviousWhenBlank_AndResumesOnSession()
    {
        var t1 = new DateTimeOffset(2026, 12, 10, 18, 0, 0, TimeSpan.Zero);
        var t2 = new DateTimeOffset(2026, 12, 11, 20, 0, 0, TimeSpan.Zero);
        var t3 = new DateTimeOffset(2026, 12, 12, 21, 0, 0, TimeSpan.Zero);

        var createdPaused = UserGame.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            t1,
            GameStatus.Paused,
            platform: "PC",
            checkpointNote: "  Parei antes da dungeon de água  ");

        Assert.That(createdPaused.Status, Is.EqualTo(GameStatus.Paused));
        Assert.That(createdPaused.LastCheckpointNote, Is.EqualTo("Parei antes da dungeon de água"));

        Assert.Throws<DomainException>(() => UserGame.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            t1,
            GameStatus.Paused,
            platform: "PC",
            checkpointNote: new string('a', 141)));

        var completedGame = UserGame.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            t1,
            GameStatus.Completed,
            platform: "PC",
            completionYear: 2025,
            gameReleaseYear: 2020);

        completedGame.ChangeStatus(GameStatus.Paused, t2, checkpointNote: "  Falta pegar a chave azul  ");
        Assert.That(completedGame.Status, Is.EqualTo(GameStatus.Paused));
        Assert.That(completedGame.CompletionYear, Is.Null);
        Assert.That(completedGame.LastCheckpointNote, Is.EqualTo("Falta pegar a chave azul"));

        // Pausar sem nova nota preserva o checkpoint anterior
        completedGame.ChangeStatus(GameStatus.Paused, t2, checkpointNote: "   ");
        Assert.That(completedGame.LastCheckpointNote, Is.EqualTo("Falta pegar a chave azul"));

        // Rejeita checkpoint > 140 chars
        Assert.Throws<DomainException>(() =>
            completedGame.ChangeStatus(GameStatus.Paused, t2, checkpointNote: new string('x', 141)));

        // Registrar sessão retoma Paused -> Playing
        completedGame.OnSessionRecorded("Peguei a chave azul", t3);
        Assert.That(completedGame.Status, Is.EqualTo(GameStatus.Playing));
        Assert.That(completedGame.LastCheckpointNote, Is.EqualTo("Peguei a chave azul"));
        Assert.That(completedGame.UpdatedAt, Is.EqualTo(t3));
    }

    [Test]
    public void UserGame_WantToPlay_HasNoPlatform_AndLeavingItRequiresOne()
    {
        var now = new DateTimeOffset(2026, 12, 10, 18, 0, 0, TimeSpan.Zero);
        var userGame = UserGame.Create(Guid.CreateVersion7(), Guid.CreateVersion7(), now, platform: "PS3");

        Assert.That(userGame.Platform, Is.Empty);
        Assert.That(userGame.GetActiveRun()!.Platform, Is.Empty);
        Assert.Throws<DomainException>(() => userGame.ChangeStatus(GameStatus.Playing, now));
        Assert.Throws<DomainException>(() => userGame.OnSessionRecorded(null, now));
        Assert.That(userGame.Status, Is.EqualTo(GameStatus.WantToPlay));

        userGame.ChangeStatus(GameStatus.Playing, now, platform: "PS5");
        Assert.That(userGame.Platform, Is.EqualTo("PS5"));

        userGame.ChangeStatus(GameStatus.WantToPlay, now);
        Assert.That(userGame.Platform, Is.Empty);
        Assert.That(userGame.PlayedPlatform, Is.Null);
    }

    [Test]
    public void GameEditionFilter_AcceptsSoloAndCooperativeCampaigns_OnlyThose()
    {
        Assert.That(Domain.Services.GameEditionFilter.HasCampaignMode([1]), Is.True);
        Assert.That(Domain.Services.GameEditionFilter.HasCampaignMode([2, 3]), Is.True);
        Assert.That(Domain.Services.GameEditionFilter.HasCampaignMode([2, 5]), Is.False);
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
    public void GameSession_Update_UpdatesBoundsAndOptionalPlayedAt_AndTrimsOrClearsNote()
    {
        var userId = Guid.CreateVersion7();
        var gameId = Guid.CreateVersion7();
        var t1 = new DateTimeOffset(2026, 12, 10, 20, 0, 0, TimeSpan.Zero);
        var t2 = new DateTimeOffset(2026, 12, 11, 22, 0, 0, TimeSpan.Zero);
        var session = GameSession.Create(userId, gameId, 60, t1, "Nota inicial");

        session.Update(120, "  Nota editada  ", t2);
        Assert.That(session.DurationMinutes, Is.EqualTo(120));
        Assert.That(session.CheckpointNote, Is.EqualTo("Nota editada"));
        Assert.That(session.PlayedAt, Is.EqualTo(t2));

        session.Update(45, "   ");
        Assert.That(session.DurationMinutes, Is.EqualTo(45));
        Assert.That(session.CheckpointNote, Is.Null);
        Assert.That(session.PlayedAt, Is.EqualTo(t2));

        Assert.Throws<DomainException>(() => session.Update(14, "Curto"));
        Assert.Throws<DomainException>(() => session.Update(1441, "Longo"));
        Assert.Throws<DomainException>(() => session.Update(60, new string('a', 141)));
    }

    [Test]
    public void UserGame_SyncLastCheckpointNote_UpdatesClearsAndValidatesLength()
    {
        var t1 = new DateTimeOffset(2026, 12, 10, 18, 0, 0, TimeSpan.Zero);
        var t2 = new DateTimeOffset(2026, 12, 11, 18, 0, 0, TimeSpan.Zero);
        var userGame = UserGame.CreateInWantToPlay(Guid.CreateVersion7(), Guid.CreateVersion7(), t1);

        userGame.SyncLastCheckpointNote("  Checkpoint 1  ", t2);
        Assert.That(userGame.LastCheckpointNote, Is.EqualTo("Checkpoint 1"));
        Assert.That(userGame.UpdatedAt, Is.EqualTo(t2));

        userGame.SyncLastCheckpointNote("   ", t2);
        Assert.That(userGame.LastCheckpointNote, Is.Null);

        Assert.Throws<DomainException>(() =>
            userGame.SyncLastCheckpointNote(new string('x', 141), t2));
    }

    [Test]
    public void GameSession_StoresPlayedAtInUtc_OnCreateAndUpdate()
    {
        var createdAt = new DateTimeOffset(2026, 12, 10, 10, 0, 0, TimeSpan.FromHours(-3));
        var session = GameSession.Create(Guid.CreateVersion7(), Guid.CreateVersion7(), 60, createdAt);

        Assert.That(session.PlayedAt.Offset, Is.EqualTo(TimeSpan.Zero));
        Assert.That(session.PlayedAt, Is.EqualTo(createdAt));

        var updatedAt = new DateTimeOffset(2026, 12, 11, 22, 0, 0, TimeSpan.FromHours(2));
        session.Update(60, null, updatedAt);

        Assert.That(session.PlayedAt.Offset, Is.EqualTo(TimeSpan.Zero));
        Assert.That(session.PlayedAt, Is.EqualTo(updatedAt));
    }
}
