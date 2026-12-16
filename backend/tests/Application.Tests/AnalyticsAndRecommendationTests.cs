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
        Assert.That(result.Recommendation.Justification, Does.Contain("75%"));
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
