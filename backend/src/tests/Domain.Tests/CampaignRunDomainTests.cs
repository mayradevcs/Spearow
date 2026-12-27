using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Domain.Services;
using NUnit.Framework;

namespace Domain.Tests;

[TestFixture]
public class CampaignRunDomainTests
{
    [Test]
    public void UserGame_GodOfWar_Ps2ThenPcReplay_PreservesBothRunsAndSyncsActiveState()
    {
        var userId = Guid.CreateVersion7();
        var gameId = Guid.CreateVersion7();
        var t1 = new DateTimeOffset(2026, 12, 1, 18, 0, 0, TimeSpan.Zero);
        var t2 = new DateTimeOffset(2026, 12, 10, 20, 0, 0, TimeSpan.Zero);

        var userGame = UserGame.Create(
            userId,
            gameId,
            t1,
            GameStatus.Completed,
            platform: "PS2",
            completionYear: 2011,
            gameReleaseYear: 2005,
            completionTier: CompletionTier.None);

        Assert.That(userGame.Runs.Count, Is.EqualTo(1));
        Assert.That(userGame.ReplayCount, Is.EqualTo(0));
        Assert.That(userGame.CompletionTier, Is.EqualTo(CompletionTier.MainStory));

        var firstRun = userGame.Runs[0];
        Assert.That(firstRun.Platform, Is.EqualTo("PS2"));
        Assert.That(firstRun.Status, Is.EqualTo(GameStatus.Completed));
        Assert.That(firstRun.CompletionTier, Is.EqualTo(CompletionTier.MainStory));
        Assert.That(firstRun.CompletedYear, Is.EqualTo(2011));
        Assert.That(firstRun.IsReplay, Is.False);

        var secondRun = userGame.AddRun("PC", GameStatus.Completed, CompletionTier.Platinum, 2021, t2);

        Assert.That(userGame.Runs.Count, Is.EqualTo(2));
        Assert.That(userGame.ReplayCount, Is.EqualTo(1));
        Assert.That(userGame.Platform, Is.EqualTo("PC"));
        Assert.That(userGame.Status, Is.EqualTo(GameStatus.Completed));
        Assert.That(userGame.CompletionTier, Is.EqualTo(CompletionTier.Platinum));
        Assert.That(userGame.CompletionYear, Is.EqualTo(2021));

        Assert.That(secondRun.IsReplay, Is.True);
        Assert.That(secondRun.Platform, Is.EqualTo("PC"));
        Assert.That(secondRun.CompletionTier, Is.EqualTo(CompletionTier.Platinum));
        Assert.That(secondRun.CompletedYear, Is.EqualTo(2021));

        // Run #1 permanece intacta no histórico
        Assert.That(firstRun.Platform, Is.EqualTo("PS2"));
        Assert.That(firstRun.CompletionTier, Is.EqualTo(CompletionTier.MainStory));
        Assert.That(firstRun.CompletedYear, Is.EqualTo(2011));
        Assert.That(firstRun.IsReplay, Is.False);
    }

    [Test]
    public void UserGame_AwardRunXp_FullThenHalfThenFlatForRepeatedPlatform()
    {
        var userGame = UserGame.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            DateTimeOffset.UtcNow,
            GameStatus.Completed,
            platform: "PS2");
        userGame.AwardRunXp(600, 900, 1200);

        var crossPlatform = userGame.AddRun("PC", GameStatus.Completed, CompletionTier.MainStory, null, DateTimeOffset.UtcNow);
        userGame.AwardRunXp(600, 900, 1200);
        var samePlatform = userGame.AddRun("ps2", GameStatus.Completed, CompletionTier.Platinum, null, DateTimeOffset.UtcNow);
        userGame.AwardRunXp(600, 900, 1200);

        Assert.That(userGame.Runs[0].XpAwarded, Is.EqualTo(140));
        Assert.That(crossPlatform.XpAwarded, Is.EqualTo(70));
        Assert.That(samePlatform.XpAwarded, Is.EqualTo(PlayerProgressionCalculator.SamePlatformReplayXp));
    }

    [Test]
    public void UserGame_AwardRunXp_IsHalfWhenAnotherVersionWasAlreadyCompleted()
    {
        var remaster = UserGame.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            DateTimeOffset.UtcNow,
            GameStatus.Completed,
            platform: "PC");

        remaster.AwardRunXp(600, 900, 1200, completedInAnotherVersion: true);

        Assert.That(remaster.Runs[0].XpAwarded, Is.EqualTo(70));
    }

    [Test]
    public void UserGame_AwardRunXp_KeepsGrantedValueAfterStatusToggleAndRunRemoval()
    {
        var userGame = UserGame.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            DateTimeOffset.UtcNow,
            GameStatus.Completed,
            platform: "PS2");
        userGame.AwardRunXp(600, null, null);
        var first = userGame.Runs[0];
        var replay = userGame.AddRun("PC", GameStatus.Completed, CompletionTier.MainStory, null, DateTimeOffset.UtcNow);
        userGame.AwardRunXp(600, null, null);

        userGame.UpdateRun(first.Id, GameStatus.Playing, null, null, DateTimeOffset.UtcNow);
        userGame.UpdateRun(first.Id, GameStatus.Completed, CompletionTier.Platinum, null, DateTimeOffset.UtcNow);
        userGame.AwardRunXp(600, null, null);
        Assert.That(first.XpAwarded, Is.EqualTo(140));

        userGame.RemoveRun(first.Id, DateTimeOffset.UtcNow);
        userGame.AwardRunXp(600, null, null);
        Assert.That(replay.XpAwarded, Is.EqualTo(70));
    }

    [Test]
    public void UserGame_AddRun_BlocksReplayWhenInWantToPlay()
    {
        var userGame = UserGame.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            DateTimeOffset.UtcNow,
            GameStatus.WantToPlay,
            platform: "Switch");

        var ex = Assert.Throws<DomainException>(() =>
            userGame.AddRun("Emulador", GameStatus.Playing, null, null, DateTimeOffset.UtcNow));
        Assert.That(ex!.Message, Does.Contain("Quero Jogar"));
    }

    [Test]
    public void CampaignRun_ValidatesCompletedYearBounds()
    {
        var ugId = Guid.CreateVersion7();
        var now = DateTimeOffset.UtcNow;
        var maxValidYear = now.Year;

        var minOk = CampaignRun.Create(ugId, "NES", GameStatus.Completed, CompletionTier.MainStory, 1970, false, now);
        var maxOk = CampaignRun.Create(ugId, "PC", GameStatus.Completed, CompletionTier.Explorer, maxValidYear, true, now);
        Assert.That(minOk.CompletedYear, Is.EqualTo(1970));
        Assert.That(maxOk.CompletedYear, Is.EqualTo(maxValidYear));

        Assert.Throws<DomainException>(() =>
            CampaignRun.Create(ugId, "PC", GameStatus.Completed, CompletionTier.MainStory, 1969, false, now));
        Assert.Throws<DomainException>(() =>
            CampaignRun.Create(ugId, "PC", GameStatus.Completed, CompletionTier.MainStory, maxValidYear + 1, false, now));
    }

    [Test]
    public void UserGame_UpdateRun_EditsSpecificRunWithoutAffectingOthers()
    {
        var t1 = new DateTimeOffset(2026, 12, 1, 18, 0, 0, TimeSpan.Zero);
        var t2 = new DateTimeOffset(2026, 12, 5, 18, 0, 0, TimeSpan.Zero);
        var t3 = new DateTimeOffset(2026, 12, 6, 18, 0, 0, TimeSpan.Zero);

        var userGame = UserGame.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            t1,
            GameStatus.Completed,
            platform: "PS2",
            completionYear: 2011,
            completionTier: CompletionTier.MainStory);

        var run1 = userGame.Runs[0];
        var run2 = userGame.AddRun("PC", GameStatus.Playing, null, null, t2);

        var updatedRun1 = userGame.UpdateRun(run1.Id, GameStatus.Completed, CompletionTier.Explorer, 2012, t3);

        Assert.That(updatedRun1, Is.Not.Null);
        Assert.That(run1.CompletionTier, Is.EqualTo(CompletionTier.Explorer));
        Assert.That(run1.CompletedYear, Is.EqualTo(2012));

        // Run #2 continua ativa e inalterada
        Assert.That(run2.Status, Is.EqualTo(GameStatus.Playing));
        Assert.That(run2.CompletionTier, Is.EqualTo(CompletionTier.None));
        Assert.That(userGame.Platform, Is.EqualTo("PC"));
        Assert.That(userGame.Status, Is.EqualTo(GameStatus.Playing));
    }

    [Test]
    public void UserGame_UpdateRun_AllowsPlatformChangeAndClearsYear()
    {
        var t1 = new DateTimeOffset(2026, 12, 1, 18, 0, 0, TimeSpan.Zero);
        var t2 = new DateTimeOffset(2026, 12, 5, 18, 0, 0, TimeSpan.Zero);
        var t3 = new DateTimeOffset(2026, 12, 6, 18, 0, 0, TimeSpan.Zero);

        var userGame = UserGame.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            t1,
            GameStatus.Completed,
            platform: "PS2",
            completionYear: 2011,
            completionTier: CompletionTier.MainStory);

        var run1 = userGame.Runs[0];
        var run2 = userGame.AddRun("PC", GameStatus.Completed, CompletionTier.Platinum, 2021, t2);

        // Alterar plataforma e limpar CompletedYear
        userGame.UpdateRun(run2.Id, GameStatus.Completed, CompletionTier.Explorer, null, t3, platform: "PS5", clearCompletedYear: true);
        Assert.That(run2.Platform, Is.EqualTo("PS5"));
        Assert.That(run2.CompletionTier, Is.EqualTo(CompletionTier.Explorer));
        Assert.That(run2.CompletedYear, Is.Null);
        Assert.That(userGame.Platform, Is.EqualTo("PS5"));
        Assert.That(userGame.CompletionYear, Is.Null);
        Assert.That(run1.Platform, Is.EqualTo("PS2"));
    }

    [Test]
    public void UserGame_RemoveRun_PromotesRemainingRunToPrimaryAndSyncsState()
    {
        var t1 = new DateTimeOffset(2026, 12, 1, 18, 0, 0, TimeSpan.Zero);
        var t2 = new DateTimeOffset(2026, 12, 5, 18, 0, 0, TimeSpan.Zero);
        var t3 = new DateTimeOffset(2026, 12, 6, 18, 0, 0, TimeSpan.Zero);

        var userGame = UserGame.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            t1,
            GameStatus.Completed,
            platform: "PS2",
            completionYear: 2011,
            completionTier: CompletionTier.MainStory);

        var run1 = userGame.Runs[0];
        var run2 = userGame.AddRun("PC", GameStatus.Completed, CompletionTier.Platinum, 2021, t2);
        Assert.That(userGame.ReplayCount, Is.EqualTo(1));

        var removed = userGame.RemoveRun(run1.Id, t3);
        Assert.That(removed, Is.Not.Null);
        Assert.That(userGame.Runs.Count, Is.EqualTo(1));
        Assert.That(userGame.ReplayCount, Is.EqualTo(0));
        Assert.That(run2.IsReplay, Is.False);
        Assert.That(userGame.Platform, Is.EqualTo("PC"));
        Assert.That(userGame.CompletionTier, Is.EqualTo(CompletionTier.Platinum));
    }
}
