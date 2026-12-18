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
    public void ShelfStatusExtensions_MapsSlugsIncludingSingularAlias()
    {
        Assert.That(ShelfStatus.Pausados.ToSlug(), Is.EqualTo("pausados"));
        Assert.That(ShelfStatusExtensions.TryFromSlug("pausados", out var s1), Is.True);
        Assert.That(s1, Is.EqualTo(ShelfStatus.Pausados));
        Assert.That(ShelfStatusExtensions.TryFromSlug("pausado", out var s2), Is.True);
        Assert.That(s2, Is.EqualTo(ShelfStatus.Pausados));
    }
}
