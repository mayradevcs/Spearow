using Domain.Entities;
using Domain.Exceptions;
using Domain.Services;
using NUnit.Framework;

namespace Domain.Tests;

[TestFixture]
public class GameTitleNormalizerTests
{
    [TestCase("Marvel’s Spider-Man", "marvel s spider man")]
    [TestCase("Marvel's Spider-Man", "marvel s spider man")]
    [TestCase("!4RC4N01D! 2: Retro Edition", "4rc4n01d 2 retro edition")]
    [TestCase("Adiboo & Paziral's Secret", "adiboo paziral s secret")]
    [TestCase("Pokémon: Café ReMix", "pokemon cafe remix")]
    [TestCase("  The   Legend   of   Zelda:  Ocarina   of Time  ", "the legend of zelda ocarina of time")]
    [TestCase("NieR:Automata", "nier automata")]
    [TestCase("", "")]
    [TestCase(null, "")]
    public void Normalize_MatchesExpectedNormalizedTitle(string? input, string expected)
    {
        var actual = GameTitleNormalizer.Normalize(input);
        Assert.That(actual, Is.EqualTo(expected));
    }

    [Test]
    public void ApplySyncedDurations_SetsSyncedTimestampEvenWhenNull_AndDoesNotOverwriteManual()
    {
        var game = Game.Create(119133, "Elden Ring", "elden-ring", null, 2022);
        var t1 = new DateTimeOffset(2026, 12, 14, 12, 0, 0, TimeSpan.Zero);

        game.ApplySyncedDurations(null, null, null, null, t1);
        Assert.That(game.DurationSyncedAtUtc, Is.EqualTo(t1));
        Assert.That(game.DurationSource, Is.Null);
        Assert.That(game.MainStoryMinutes, Is.Null);

        var t2 = t1.AddMinutes(5);
        game.SetManualDurations(3000, 4500, 6000, t2);
        Assert.That(game.DurationSource, Is.EqualTo("manual"));
        Assert.That(game.MainStoryMinutes, Is.EqualTo(3000));
        Assert.That(game.ExplorerMinutes, Is.EqualTo(4500));
        Assert.That(game.CompletionistMinutes, Is.EqualTo(6000));

        var t3 = t2.AddMinutes(5);
        game.ApplySyncedDurations(100, 200, 300, "seed", t3);
        Assert.That(game.DurationSource, Is.EqualTo("manual"));
        Assert.That(game.MainStoryMinutes, Is.EqualTo(3000));
        Assert.That(game.DurationSyncedAtUtc, Is.EqualTo(t2));
    }

    [Test]
    public void SetManualDurations_RejectsNegativeValues()
    {
        var game = Game.Create(14593, "Hollow Knight", "hollow-knight", null, 2017);
        var now = DateTimeOffset.UtcNow;

        Assert.Throws<DomainException>(() => game.SetManualDurations(-1, 100, 200, now));
        Assert.Throws<DomainException>(() => game.SetManualDurations(100, -5, 200, now));
        Assert.Throws<DomainException>(() => game.SetManualDurations(100, 200, -10, now));
    }

    [Test]
    public void NeedsDurationSync_ReturnsTrueForIgdbWithoutMainStory()
    {
        var game = Game.Create(19560, "Marvel’s Spider-Man", "marvels-spider-man", null, 2018);
        var t1 = new DateTimeOffset(2026, 12, 14, 12, 0, 0, TimeSpan.Zero);

        Assert.That(game.NeedsDurationSync(), Is.True);

        game.ApplySyncedDurations(null, null, 1920, "igdb", t1);
        Assert.That(game.NeedsDurationSync(), Is.True);

        game.ApplySyncedDurations(990, 1440, 1920, "seed", t1.AddMinutes(1));
        Assert.That(game.NeedsDurationSync(), Is.False);
    }
}
