using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using NUnit.Framework;

namespace Domain.Tests;

[TestFixture]
public class GameAndShelfDomainTests
{
    [Test]
    public void Game_Create_UsesUuidV7_AndStripsEmulatorFromOfficialPlatforms()
    {
        var game = Game.Create(
            igdbId: 250616,
            title: "Clair Obscur: Expedition 33",
            coverUrl: "https://example.com/cover.jpg",
            releaseYear: 2025,
            genres: ["RPG"],
            officialPlatforms: ["PC", "PlayStation 5", "Portátil", "Emulador"],
            hasSinglePlayerCampaign: true,
            igdbGameType: 0,
            versionParentId: null);

        Assert.That(game.Id.Version, Is.EqualTo(7));
        Assert.That(game.OfficialPlatforms, Is.EquivalentTo(new[] { "PC", "PlayStation 5" }));
        Assert.That(
            game.GetAvailableShelfPlatforms(),
            Is.EqualTo(new[] { "PC", "PlayStation 5", "Portátil", "Emulador" }));

        var consoleOnly = Game.Create(
            igdbId: 40001,
            title: "Ben 10: Protector of Earth",
            coverUrl: "https://example.com/ben10.jpg",
            releaseYear: 2007,
            genres: ["Action"],
            officialPlatforms: ["PS2", "PSP", "DS", "Retrô"],
            hasSinglePlayerCampaign: true,
            igdbGameType: 0,
            versionParentId: null);

        Assert.That(consoleOnly.OfficialPlatforms, Is.EqualTo(new[] { "PS2", "PSP", "DS", "Retrô" }));
        Assert.That(
            consoleOnly.GetAvailableShelfPlatforms(),
            Is.EqualTo(new[] { "PS2", "PSP", "DS", "Retrô", "PC", "Portátil", "Emulador" }));
    }

    [Test]
    public void Game_Create_RejectsNonCampaignOrDlcOrBundle()
    {
        Assert.Throws<DomainException>(() =>
            Game.Create(1, "Valorant", "url", 2020, ["Shooter"], ["PC"], false, 0, null));

        Assert.Throws<DomainException>(() =>
            Game.Create(2, "Shadow of the Erdtree", "url", 2024, ["RPG"], ["PC"], true, 1, null));

        Assert.Throws<DomainException>(() =>
            Game.Create(3, "Edition Bundle", "url", 2024, ["RPG"], ["PC"], true, 3, 100));
    }

    [Test]
    public void ShelfEntry_CannotStartInCompleted_OrMoveToCompletedWithoutManualCompletion()
    {
        var userId = Guid.CreateVersion7();
        var game = Game.Create(10, "Hollow Knight", "url", 2017, ["Metroidvania"], ["PC"], true, 0, null);

        Assert.Throws<DomainException>(() =>
            UserGameEntry.Create(userId, game, "PC", ShelfStatus.Finalizados));

        var entry = UserGameEntry.Create(userId, game, "PC", ShelfStatus.JogandoAgora);
        Assert.That(entry.Id.Version, Is.EqualTo(7));
        Assert.That(entry.PercentageReached, Is.EqualTo(0));

        Assert.Throws<DomainException>(() => entry.MoveTo(ShelfStatus.Finalizados));
    }

    [Test]
    public void ShelfEntry_ProgressLog_DecouplesMinutesFromPercentage_AndDoesNotAutoCompleteAt100()
    {
        var userId = Guid.CreateVersion7();
        var game = Game.Create(11, "Hollow Knight", "url", 2017, ["Metroidvania"], ["PC"], true, 0, null);
        var entry = UserGameEntry.Create(userId, game, "Emulador", ShelfStatus.JogandoAgora);

        entry.LogProgress(100, 90, "   Chefão final   ", new DateOnly(2026, 11, 28));

        Assert.That(entry.PercentageReached, Is.EqualTo(100));
        Assert.That(entry.Status, Is.EqualTo(ShelfStatus.JogandoAgora));
        Assert.That(entry.Logs.Count, Is.EqualTo(1));
        Assert.That(entry.Logs[0].MinutesPlayed, Is.EqualTo(90));
        Assert.That(entry.Logs[0].Note, Is.EqualTo("Chefão final"));

        Assert.Throws<DomainException>(() =>
            entry.LogProgress(101, 10, null, new DateOnly(2026, 11, 28)));
    }

    [Test]
    public void ShelfEntry_Complete_ValidatesYearBetweenReleaseYearAndCurrentYear()
    {
        var userId = Guid.CreateVersion7();
        var game = Game.Create(12, "Elden Ring", "url", 2022, ["Action RPG"], ["PC"], true, 0, null);
        var entry = UserGameEntry.Create(userId, game, "PC", ShelfStatus.JogandoAgora);
        var fakeTime = new FixedTimeProvider(new DateTimeOffset(2026, 11, 28, 12, 0, 0, TimeSpan.Zero));

        Assert.Throws<DomainException>(() => entry.Complete(true, false, 2020, game.ReleaseYear, fakeTime));
        Assert.Throws<DomainException>(() => entry.Complete(true, false, 2027, game.ReleaseYear, fakeTime));

        entry.Complete(true, true, 2026, game.ReleaseYear, fakeTime);
        Assert.That(entry.Status, Is.EqualTo(ShelfStatus.Finalizados));
        Assert.That(entry.CompletedMainStory, Is.True);
        Assert.That(entry.Completed100Percent, Is.True);
        Assert.That(entry.CompletionYear, Is.EqualTo(2026));
    }

    [Test]
    public void User_DefaultsToPrivateProfile_AndGeneratesInitialsAndFirstName()
    {
        var user = User.Create("Mayra Silva", "@mayra silva", "mayra@spearow.app");

        Assert.That(user.Id.Version, Is.EqualTo(7));
        Assert.That(user.Username, Is.EqualTo("mayrasilva"));
        Assert.That(user.IsPublicProfile, Is.False);
        Assert.That(user.EmailConfirmed, Is.False);
        Assert.That(user.GetInitials(), Is.EqualTo("MS"));
        Assert.That(user.GetFirstName(), Is.EqualTo("Mayra"));
    }

    [Test]
    public void ShelfEntry_RecordSession_PromotesQueroJogarToJogandoAgora_AndUpdatesLastCheckpointNote()
    {
        var userId = Guid.CreateVersion7();
        var game = Game.Create(13, "Chrono Trigger", "url", 1995, ["RPG"], ["PC"], true, 0, null);
        var entry = UserGameEntry.Create(userId, game, "PC", ShelfStatus.QueroJogar);

        var log = entry.RecordSession(90, "  Cheguei em 600 AD pela primeira vez  ", new DateOnly(2026, 12, 9));

        Assert.That(entry.Status, Is.EqualTo(ShelfStatus.JogandoAgora));
        Assert.That(entry.LastCheckpointNote, Is.EqualTo("Cheguei em 600 AD pela primeira vez"));
        Assert.That(log.MinutesPlayed, Is.EqualTo(90));
        Assert.That(entry.Logs.Count, Is.EqualTo(1));
    }

    [Test]
    public void ShelfEntry_RecordSession_DoesNotDemoteFinalizados_AndValidatesDurationAndCheckpointLength()
    {
        var userId = Guid.CreateVersion7();
        var game = Game.Create(14, "Hollow Knight", "url", 2017, ["Metroidvania"], ["PC"], true, 0, null);
        var entry = UserGameEntry.Create(userId, game, "PC", ShelfStatus.JogandoAgora);
        var fakeTime = new FixedTimeProvider(new DateTimeOffset(2026, 12, 9, 12, 0, 0, TimeSpan.Zero));
        entry.Complete(true, false, 2026, game.ReleaseYear, fakeTime);

        entry.RecordSession(60, "Pantheon replay", new DateOnly(2026, 12, 9));
        Assert.That(entry.Status, Is.EqualTo(ShelfStatus.Finalizados));
        Assert.That(entry.LastCheckpointNote, Is.EqualTo("Pantheon replay"));

        Assert.Throws<DomainException>(() => entry.RecordSession(10, null, new DateOnly(2026, 12, 9)));
        Assert.Throws<DomainException>(() => entry.RecordSession(25, null, new DateOnly(2026, 12, 9)));
        Assert.Throws<DomainException>(() => entry.RecordSession(1455, null, new DateOnly(2026, 12, 9)));
        Assert.Throws<DomainException>(() => entry.RecordSession(30, new string('a', 141), new DateOnly(2026, 12, 9)));
    }

    [Test]
    public void ShelfStatusExtensions_And_PausedEntryResumeOnSession()
    {
        Assert.That(ShelfStatus.Pausados.ToSlug(), Is.EqualTo("pausados"));
        Assert.That(ShelfStatusExtensions.TryFromSlug("pausados", out var s1), Is.True);
        Assert.That(s1, Is.EqualTo(ShelfStatus.Pausados));
        Assert.That(ShelfStatusExtensions.TryFromSlug("pausado", out var s2), Is.True);
        Assert.That(s2, Is.EqualTo(ShelfStatus.Pausados));

        var userId = Guid.CreateVersion7();
        var game = Game.Create(15, "Baldur's Gate 3", "url", 2023, ["RPG"], ["PC"], true, 0, null);
        var entry = UserGameEntry.Create(userId, game, "PC", ShelfStatus.JogandoAgora);

        entry.MoveTo(ShelfStatus.Pausados, "Parei no Ato II antes da torre");
        Assert.That(entry.Status, Is.EqualTo(ShelfStatus.Pausados));
        Assert.That(entry.LastCheckpointNote, Is.EqualTo("Parei no Ato II antes da torre"));

        entry.RecordSession(45, "Entrei na torre", new DateOnly(2026, 12, 14));
        Assert.That(entry.Status, Is.EqualTo(ShelfStatus.JogandoAgora));
        Assert.That(entry.LastCheckpointNote, Is.EqualTo("Entrei na torre"));
    }

    private sealed class FixedTimeProvider(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;
    }
}
