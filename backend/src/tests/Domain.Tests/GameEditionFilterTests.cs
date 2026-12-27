using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Domain.Services;
using NUnit.Framework;

namespace Domain.Tests;

[TestFixture]
public class GameEditionFilterTests
{
    [TestCase("The Legend of Zelda: Breath of the Wild - Limited Edition")]
    [TestCase("Elden Ring: Collector's Edition")]
    [TestCase("Elden Ring (Collector’s Edition)")]
    [TestCase("Cyberpunk 2077 [Deluxe Edition]")]
    [TestCase("Skyrim Special Edition")]
    [TestCase("Super Street Fighter IV — Ultimate Edition")]
    [TestCase("Resident Evil 5 Gold Edition")]
    [TestCase("Bloodborne: GOTY Edition")]
    [TestCase("The Witcher 3: Wild Hunt - Game of the Year Edition")]
    [TestCase("Final Fantasy XVI - Day One Edition")]
    [TestCase("Metaphor: ReFantazio Steelbook Edition")]
    [TestCase("The Legend of Zelda: Breath of the Wild - Nintendo Switch 2 Edition")]
    [TestCase("Xenoblade Chronicles 3: Nintendo Switch 2 Edition")]
    public void IsCommercialEditionTitle_RejectsCommercialEditionSuffixes(string title)
    {
        Assert.That(GameEditionFilter.IsCommercialEditionTitle(title), Is.True);
    }

    [TestCase("The Legend of Zelda: Breath of the Wild")]
    [TestCase("Final Fantasy VII Remake")]
    [TestCase("The Last of Us Remastered")]
    [TestCase("Dark Souls: Remastered")]
    [TestCase("Resident Evil 4 Remake")]
    [TestCase("Super Smash Bros. Ultimate")]
    [TestCase("Hollow Knight")]
    [TestCase("Silent Hill 2")]
    [TestCase("Kirby and the Forgotten Land: Nintendo Switch 2 Edition + Star-Crossed World")]
    public void IsCommercialEditionTitle_PreservesBaseGamesRemakesAndRemasters(string title)
    {
        Assert.That(GameEditionFilter.IsCommercialEditionTitle(title), Is.False);
    }

    [TestCase(0, true)]
    [TestCase(8, true)]
    [TestCase(1, false)]
    [TestCase(2, true)]
    [TestCase(3, false)]
    [TestCase(4, true)]
    [TestCase(5, false)]
    [TestCase(9, true)]
    [TestCase(10, true)]
    [TestCase(11, false)]
    [TestCase(13, false)]
    [TestCase(14, false)]
    public void IsAllowedIgdbGameType_AllowsCampaignTypesOnly(int gameType, bool expected)
    {
        Assert.That(GameEditionFilter.IsAllowedIgdbGameType(gameType, igdbId: 1), Is.EqualTo(expected));
    }

    [Test]
    public void Game_Create_AcceptsMainAndRemake_AndRejectsNoCampaignCommercialEditionsAndDisallowedTypes()
    {
        var mainGame = Game.Create(101, "God of War", "url", 2005, ["Ação & Combate"], ["PS2"], true, igdbGameType: 0);
        var remake = Game.Create(102, "Final Fantasy VII Remake", "url", 2020, ["RPG"], ["PS4", "PS5"], true, igdbGameType: 8);

        Assert.That(mainGame.Title, Is.EqualTo("God of War"));
        Assert.That(remake.Title, Is.EqualTo("Final Fantasy VII Remake"));

        Assert.Throws<DomainException>(() =>
            Game.Create(200, "Valorant", "url", 2020, ["Shooter"], ["PC"], hasSinglePlayerCampaign: false, igdbGameType: 0));

        Assert.Throws<DomainException>(() =>
            Game.Create(201, "The Legend of Zelda: Breath of the Wild - Limited Edition", "url", 2017, ["Aventura"], ["Switch"], true, igdbGameType: 0));

        Assert.Throws<DomainException>(() =>
            Game.Create(202, "Elden Ring", "url", 2022, ["RPG"], ["PC"], true, igdbGameType: 0, versionParentId: 119133));

        foreach (var disallowedType in new[] { 1, 3, 5, 11, 13, 14 })
        {
            Assert.Throws<DomainException>(() =>
                Game.Create(200 + disallowedType, "Invalid Entry", "url", 2022, ["RPG"], ["PC"], true, igdbGameType: disallowedType));
        }

        Assert.Throws<DomainException>(() =>
            Game.Create(203, "Zelda: Breath of the Wild - Collector's Edition", "zelda-collectors", null, 2017));
    }

    [Test]
    public void Game_UnreleasedValidation_RejectsNonWantToPlayStatusForFutureRelease()
    {
        var now = new DateTimeOffset(2026, 12, 17, 0, 0, 0, TimeSpan.Zero);
        var futureRelease = new DateTimeOffset(2027, 10, 15, 0, 0, 0, TimeSpan.Zero);
        var futureGame = Game.Create(
            igdbId: 999901,
            title: "Future Odyssey",
            slug: "future-odyssey",
            coverUrl: null,
            releaseYear: 2027,
            firstReleaseDate: futureRelease);

        Assert.That(futureGame.FirstReleaseDate, Is.EqualTo(futureRelease));
        Assert.That(futureGame.IsUnreleased(now), Is.True);
        Assert.DoesNotThrow(() => futureGame.EnsureStatusAllowed(GameStatus.WantToPlay, now));

        foreach (var blocked in new[] { GameStatus.Playing, GameStatus.Paused, GameStatus.Completed })
        {
            Assert.Throws<DomainException>(() => futureGame.EnsureStatusAllowed(blocked, now));
        }
    }
}
