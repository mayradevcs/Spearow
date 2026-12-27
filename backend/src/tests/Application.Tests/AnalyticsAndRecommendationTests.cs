using Application.Analytics;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using NUnit.Framework;

namespace Application.Tests;

[TestFixture]
public class AnalyticsAndRecommendationTests
{
    [Test]
    public void AnalyticsCalculator_AggregatesSessions_AndRecommendsCandidateByDominantGenreAffinity()
    {
        var userId = Guid.CreateVersion7();
        var today = new DateTimeOffset(2026, 11, 28, 12, 0, 0, TimeSpan.Zero);
        var timeProvider = new FixedTimeProvider(today);

        var g1 = Game.Create(1, "Hollow Knight", "hollow-knight", "url1", 2017, ["Metroidvania"], ["PC"]);
        var g2 = Game.Create(2, "Clair Obscur", "clair-obscur", "url2", 2025, ["RPG"], ["PC"]);
        var g3 = Game.Create(3, "Blasphemous", "blasphemous", "url3", 2019, ["Metroidvania"], ["PC"]);

        var g4 = Game.Create(4, "Doom Eternal", "doom-eternal", "url4", 2020, ["Shooter"], ["PC"]);

        var ug1 = UserGame.Create(userId, g1.Id, today, GameStatus.Playing, platform: "PC");
        var ug2 = UserGame.Create(userId, g2.Id, today, GameStatus.Playing, platform: "PC");
        var s1 = GameSession.Create(userId, g1.Id, 180, today.AddDays(-1), "Cidade das Lágrimas");
        var s2 = GameSession.Create(userId, g2.Id, 60, today, "Ato I");

        var result = Compute(
            [(ug1, g1), (ug2, g2)],
            [s1, s2],
            [g1, g2, g4, g3],
            timeProvider);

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
        var now = new DateTimeOffset(2026, 12, 17, 10, 0, 0, TimeSpan.Zero);
        var timeProvider = new FixedTimeProvider(now);

        var g1 = Game.Create(101, "Portal 2", "portal-2", "url1", 2011, ["Puzzle"], ["PC"]);
        var g2 = Game.Create(102, "Doom Eternal", "doom-eternal", "url2", 2020, ["Shooter"], ["PC"]);
        var g3 = Game.Create(103, "Tetris", "tetris", "url3", 1984, ["Puzzle"], ["NES"]);
        var g4 = Game.Create(104, "Celeste", "celeste", "url4", 2018, ["Plataforma"], ["PC"]);
        var g5 = Game.Create(105, "Hades", "hades", "url5", 2020, ["RPG"], ["Switch"]);

        var ug1 = UserGame.Create(userId, g1.Id, now, GameStatus.Completed, platform: "PC", completionYear: 2026, gameReleaseYear: 2011);
        var ug2 = UserGame.Create(userId, g2.Id, now, GameStatus.Playing, platform: "PC");
        var ug3 = UserGame.Create(userId, g3.Id, now, GameStatus.Completed, platform: "Emulador", completionYear: 2026, gameReleaseYear: 1984);
        var ug4 = UserGame.CreateInWantToPlay(userId, g4.Id, now);
        var ug5 = UserGame.CreateInWantToPlay(userId, g5.Id, now);
        ug5.ChangeStatus(GameStatus.Paused, now, platform: "Switch");

        // Minutos altos no emulador não devem pesar na distribuição (conta jogos, não tempo)
        var longSession = GameSession.Create(userId, g3.Id, 500, now.AddDays(-1), "Muito tempo no emulador");

        var result = Compute(
            [(ug1, g1), (ug2, g2), (ug3, g3), (ug4, g4), (ug5, g5)],
            [longSession],
            [g1, g2, g3, g4, g5],
            timeProvider);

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
    public void AnalyticsCalculator_ComputeFromProjections_IncludesRealGameSessions()
    {
        var userId = Guid.CreateVersion7();
        var today = new DateTimeOffset(2026, 12, 15, 12, 0, 0, TimeSpan.Zero);
        var timeProvider = new FixedTimeProvider(today);

        var g1 = Game.Create(10, "Grand Theft Auto: San Andreas", "gta-sa", "url-gta", 2004, ["Shooter"], ["PC"]);
        var ug1 = UserGame.CreateInWantToPlay(userId, g1.Id, today);
        var session = GameSession.Create(userId, g1.Id, 90, today, "Missão em Los Santos");
        ug1.OnSessionRecorded("Missão em Los Santos", today, platform: "PC");

        var result = Compute(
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

    private static AnalyticsDto Compute(
        IReadOnlyList<(UserGame UserGame, Game Game)> userGames,
        IReadOnlyList<GameSession> sessions,
        IReadOnlyList<Game> catalog,
        TimeProvider timeProvider) =>
        AnalyticsCalculator.ComputeFromProjections(
            [.. userGames.Select(x => new AnalyticsCalculator.AnalyticsUserGameProjection(
                x.UserGame.Id, x.Game.Id, x.Game.Title, x.UserGame.Platform, x.UserGame.PlayedPlatform,
                x.Game.Genres, x.UserGame.Status))],
            [.. sessions.Select(s => new AnalyticsCalculator.AnalyticsSessionProjection(
                s.Id, s.GameId, s.DurationMinutes, s.CheckpointNote, s.PlayedAt))],
            [.. catalog.Select(g => new AnalyticsCalculator.AnalyticsCatalogGameProjection(
                g.Id, g.Title, g.CoverUrl, g.ReleaseYear, g.Genres, g.OfficialPlatforms))],
            timeProvider);

    private sealed class FixedTimeProvider(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;
    }
}
