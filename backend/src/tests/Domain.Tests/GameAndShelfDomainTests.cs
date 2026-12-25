using Domain.Entities;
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
            Game.GetAvailableShelfPlatforms(game.OfficialPlatforms),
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
            Game.GetAvailableShelfPlatforms(consoleOnly.OfficialPlatforms),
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
    public void User_DefaultsToPublicProfile_AndInitializesUtcAuditFields()
    {
        var createdAt = new DateTimeOffset(2026, 12, 20, 15, 0, 0, TimeSpan.FromHours(-3));
        var user = User.Create("Mayra Silva", "@mayra silva", "mayra@spearow.app", createdAt);

        Assert.That(user.Id.Version, Is.EqualTo(7));
        Assert.That(user.Username, Is.EqualTo("mayrasilva"));
        Assert.That(user.IsProfilePublic, Is.True);
        Assert.That(user.EmailConfirmed, Is.False);
        Assert.That(user.CreatedAtUtc, Is.EqualTo(createdAt.ToUniversalTime()));
        Assert.That(user.CreatedAtUtc.Offset, Is.EqualTo(TimeSpan.Zero));
        Assert.That(user.OnboardingCompletedAtUtc, Is.Null);

        var completedAt = new DateTimeOffset(2026, 12, 20, 18, 30, 0, TimeSpan.Zero);
        user.CompleteOnboarding(completedAt, bio: "  Foco em RPGs  ", favoritePlatform: "PC", ownedPlatforms: ["PC", "Switch", "pc"]);
        Assert.That(user.OnboardingCompletedAtUtc, Is.EqualTo(completedAt));
        Assert.That(user.UpdatedAtUtc, Is.EqualTo(completedAt));
        Assert.That(user.Bio, Is.EqualTo("Foco em RPGs"));
        Assert.That(user.FavoritePlatform, Is.EqualTo("PC"));
        Assert.That(user.OwnedPlatforms, Is.EqualTo(new[] { "PC", "Switch" }));

        var later = completedAt.AddMinutes(10);
        user.CompleteOnboarding(later);
        Assert.That(user.OnboardingCompletedAtUtc, Is.EqualTo(completedAt));
    }
}
