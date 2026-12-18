using Application.Analytics;
using Domain.Entities;
using Domain.Enums;
using NUnit.Framework;

namespace Application.Tests;

[TestFixture]
public class AnalyticsAndRecommendationTests
{
    [Test]
    public void AnalyticsCalculator_ComputesTimeWeightedDistribution_AndCatalogRecommendation()
    {
        var userId = Guid.CreateVersion7();
        var today = new DateTimeOffset(2026, 11, 28, 12, 0, 0, TimeSpan.Zero);
        var timeProvider = new FixedTimeProvider(today);

        var g1 = Game.Create(1, "Hollow Knight", "url1", 2017, ["Metroidvania"], ["PC"], true, 0, null);
        var g2 = Game.Create(2, "Clair Obscur", "url2", 2025, ["RPG"], ["PC"], true, 0, null);
        var g3 = Game.Create(3, "Blasphemous", "url3", 2019, ["Metroidvania"], ["PC"], true, 0, null);

        var e1 = UserGameEntry.Create(userId, g1, "PC", ShelfStatus.JogandoAgora);
        e1.LogProgress(50, 180, "Cidade das Lágrimas", new DateOnly(2026, 11, 27));

        var e2 = UserGameEntry.Create(userId, g2, "PC", ShelfStatus.JogandoAgora);
        e2.LogProgress(20, 60, "Ato I", new DateOnly(2026, 11, 28));

        var result = AnalyticsCalculator.Compute([e1, e2], [g1, g2, g3], timeProvider);

        Assert.That(result.TotalMinutes, Is.EqualTo(240));
        Assert.That(result.TotalSessions, Is.EqualTo(2));
        Assert.That(result.DominantGenre, Is.EqualTo("Metroidvania"));
        Assert.That(result.TodaySummary.TotalMinutes, Is.EqualTo(60));
        Assert.That(result.YesterdaySummary.TotalMinutes, Is.EqualTo(180));
        Assert.That(result.Recommendation, Is.Not.Null);
        Assert.That(result.Recommendation!.Title, Is.EqualTo("Blasphemous"));
        Assert.That(result.Recommendation.IsFromCatalog, Is.True);
        Assert.That(result.Recommendation.Justification, Does.Contain("50%"));
    }

    [Test]
    public void AnalyticsCalculator_DistributionsCountOnlyPlayingAndCompletedGames_IgnoringMinutesAndOtherStatuses()
    {
        var userId = Guid.CreateVersion7();
        var timeProvider = new FixedTimeProvider(new DateTimeOffset(2026, 12, 17, 10, 0, 0, TimeSpan.Zero));

        var g1 = Game.Create(101, "Portal 2", "url1", 2011, ["Puzzle"], ["PC"], true, 0, null);
        var g2 = Game.Create(102, "Doom Eternal", "url2", 2020, ["Shooter"], ["PC"], true, 0, null);
        var g3 = Game.Create(103, "Tetris", "url3", 1984, ["Puzzle"], ["NES"], true, 0, null);
        var g4 = Game.Create(104, "Celeste", "url4", 2018, ["Plataforma"], ["PC"], true, 0, null);
        var g5 = Game.Create(105, "Hades", "url5", 2020, ["RPG"], ["Switch"], true, 0, null);

        var e1 = UserGameEntry.Create(userId, g1, "PC", ShelfStatus.JogandoAgora);
        e1.Complete(true, false, 2026, g1.ReleaseYear, timeProvider);
        var e2 = UserGameEntry.Create(userId, g2, "PC", ShelfStatus.JogandoAgora);
        var e3 = UserGameEntry.Create(userId, g3, "Emulador", ShelfStatus.JogandoAgora);
        e3.LogProgress(100, 500, "Muito tempo no emulador", new DateOnly(2026, 12, 16));
        e3.Complete(true, false, 2026, g3.ReleaseYear, timeProvider);

        var e4 = UserGameEntry.Create(userId, g4, "Emulador", ShelfStatus.QueroJogar);
        var e5 = UserGameEntry.Create(userId, g5, "Switch", ShelfStatus.JogandoAgora);
        e5.MoveTo(ShelfStatus.Abandonados);

        var result = AnalyticsCalculator.Compute([e1, e2, e3, e4, e5], [g1, g2, g3, g4, g5], timeProvider);

        Assert.That(result.PlatformDistribution, Has.Count.EqualTo(2));
        Assert.That(result.PlatformDistribution[0].Name, Is.EqualTo("PC"));
        Assert.That(result.PlatformDistribution[0].GameCount, Is.EqualTo(2));
        Assert.That(result.PlatformDistribution[0].SharePct, Is.EqualTo(67));
        Assert.That(result.PlatformDistribution[1].Name, Is.EqualTo("Emulador"));
        Assert.That(result.PlatformDistribution[1].GameCount, Is.EqualTo(1));
        Assert.That(result.PlatformDistribution[1].SharePct, Is.EqualTo(33));

        Assert.That(result.GenreDistribution, Has.Count.EqualTo(2));
        Assert.That(result.GenreDistribution[0].Name, Is.EqualTo("Puzzle"));
        Assert.That(result.GenreDistribution[0].GameCount, Is.EqualTo(2));
        Assert.That(result.GenreDistribution[0].SharePct, Is.EqualTo(67));
        Assert.That(result.GenreDistribution[1].Name, Is.EqualTo("Shooter"));
        Assert.That(result.GenreDistribution[1].GameCount, Is.EqualTo(1));
        Assert.That(result.GenreDistribution[1].SharePct, Is.EqualTo(33));
    }

    [Test]
    public void AnalyticsCalculator_ComputeFromUserGames_IncludesRealGameSessions()
    {
        var userId = Guid.CreateVersion7();
        var today = new DateTimeOffset(2026, 12, 15, 12, 0, 0, TimeSpan.Zero);
        var timeProvider = new FixedTimeProvider(today);

        var g1 = Game.Create(10, "Grand Theft Auto: San Andreas", "gta-sa", "url-gta", 2004, ["Shooter"], ["PC"]);
        var ug1 = UserGame.CreateInWantToPlay(userId, g1.Id, today, "PC");
        var session = GameSession.Create(userId, g1.Id, 90, today, "Missão em Los Santos");
        ug1.OnSessionRecorded("Missão em Los Santos", today);

        var result = AnalyticsCalculator.ComputeFromUserGames(
            [(ug1, g1)],
            [session],
            [g1],
            timeProvider);

        Assert.That(result.TotalMinutes, Is.EqualTo(90));
        Assert.That(result.TotalSessions, Is.EqualTo(1));
        Assert.That(result.RecentSessions, Has.Count.EqualTo(1));
        Assert.That(result.RecentSessions[0].GameTitle, Is.EqualTo("Grand Theft Auto: San Andreas"));
        Assert.That(result.RecentSessions[0].MinutesPlayed, Is.EqualTo(90));
        Assert.That(result.RecentSessions[0].Note, Is.EqualTo("Missão em Los Santos"));
    }

    private sealed class FixedTimeProvider(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;
    }
}
