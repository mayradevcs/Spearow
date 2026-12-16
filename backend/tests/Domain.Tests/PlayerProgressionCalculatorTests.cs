using Domain.Enums;
using Domain.Services;
using NUnit.Framework;

namespace Domain.Tests;

[TestFixture]
public class PlayerProgressionCalculatorTests
{
    private static readonly DateTimeOffset BaseTime = new(2026, 1, 1, 12, 0, 0, TimeSpan.Zero);

    [Test]
    public void EmptyOrOnlyNonCompletedRuns_ReturnsNoobWithZeroStats()
    {
        var empty = PlayerProgressionCalculator.Calculate([]);
        Assert.That(empty.RankTier, Is.EqualTo(1));
        Assert.That(empty.MaxRankTier, Is.EqualTo(11));
        Assert.That(empty.RankTitle, Is.EqualTo("Noob"));
        Assert.That(empty.NextRankTitle, Is.EqualTo("Casual"));
        Assert.That(empty.TotalXp, Is.EqualTo(0));
        Assert.That(empty.TotalCompletedRuns, Is.EqualTo(0));
        Assert.That(empty.TotalUniqueCompletedGames, Is.EqualTo(0));
        Assert.That(empty.TotalReplays, Is.EqualTo(0));
        Assert.That(empty.DistinctGenres, Is.EqualTo(0));
        Assert.That(empty.DistinctPlatforms, Is.EqualTo(0));
        Assert.That(empty.TotalPlatinums, Is.EqualTo(0));
        Assert.That(empty.NextRank, Is.EqualTo(new NextRankRequirements(5, 2, 1, 0)));

        var onlyActive = PlayerProgressionCalculator.Calculate([
            new GameProgressionInput(
                Guid.CreateVersion7(),
                ["RPG", "Aventura"],
                MainStoryMinutes: 1200,
                ExplorerMinutes: 1800,
                CompletionistMinutes: 2400,
                Runs:
                [
                    new CompletedRunInput("PC", GameStatus.Playing, CompletionTier.None, null, BaseTime),
                    new CompletedRunInput("PS5", GameStatus.WantToPlay, CompletionTier.None, null, BaseTime.AddDays(1)),
                    new CompletedRunInput("Switch", GameStatus.Paused, CompletionTier.None, null, BaseTime.AddDays(2)),
                    new CompletedRunInput("Xbox", GameStatus.Dropped, CompletionTier.None, null, BaseTime.AddDays(3))
                ])
        ]);

        Assert.That(onlyActive.RankTier, Is.EqualTo(1));
        Assert.That(onlyActive.TotalXp, Is.EqualTo(0));
        Assert.That(onlyActive.TotalCompletedRuns, Is.EqualTo(0));
        Assert.That(onlyActive.DistinctGenres, Is.EqualTo(0));
        Assert.That(onlyActive.DistinctPlatforms, Is.EqualTo(0));
    }

    [Test]
    public void CompletedRunOnPs2In2011_WithActivePlayingReplayOnPc_PreservesFullXpAndCounts()
    {
        // 10h MainStory -> BaseXp = 80 + (10 * 6) = 140 -> 1.0x * 1.0x = 140 XP
        var result = PlayerProgressionCalculator.Calculate([
            new GameProgressionInput(
                Guid.CreateVersion7(),
                ["Ação", "Aventura"],
                MainStoryMinutes: 600,
                ExplorerMinutes: 900,
                CompletionistMinutes: 1200,
                Runs:
                [
                    new CompletedRunInput("PS2", GameStatus.Completed, CompletionTier.MainStory, 2011, BaseTime),
                    new CompletedRunInput("PC", GameStatus.Playing, CompletionTier.None, null, BaseTime.AddYears(1))
                ])
        ]);

        Assert.That(result.TotalXp, Is.EqualTo(140));
        Assert.That(result.TotalCompletedRuns, Is.EqualTo(1));
        Assert.That(result.TotalUniqueCompletedGames, Is.EqualTo(1));
        Assert.That(result.TotalReplays, Is.EqualTo(0));
        Assert.That(result.DistinctPlatforms, Is.EqualTo(1));
        Assert.That(result.DistinctGenres, Is.EqualTo(2));
        Assert.That(result.TotalPlatinums, Is.EqualTo(0));
    }

    [Test]
    public void OutOfOrderReplays_2021RegisteredBefore2011_Applies1xToOldestAnd05xToReplay()
    {
        // MainStory = 600m (10h) -> BaseXp = 140 -> 1.0x (2011) = 140 XP
        // Platinum = 1200m (20h) -> BaseXp = 80 + (20 * 6) = 200 -> 1.6x * 0.5x (2021) = 160 XP
        // If order were reversed (2021 = 1.0x, 2011 = 0.5x): 320 + 70 = 390 XP (must be 300 XP)
        var result = PlayerProgressionCalculator.Calculate([
            new GameProgressionInput(
                Guid.CreateVersion7(),
                ["Ação"],
                MainStoryMinutes: 600,
                ExplorerMinutes: 900,
                CompletionistMinutes: 1200,
                Runs:
                [
                    new CompletedRunInput("PC", GameStatus.Completed, CompletionTier.Platinum, 2021, BaseTime),
                    new CompletedRunInput("PS2", GameStatus.Completed, CompletionTier.MainStory, 2011, BaseTime.AddDays(5))
                ])
        ]);

        Assert.That(result.TotalXp, Is.EqualTo(300));
        Assert.That(result.TotalCompletedRuns, Is.EqualTo(2));
        Assert.That(result.TotalUniqueCompletedGames, Is.EqualTo(1));
        Assert.That(result.TotalReplays, Is.EqualTo(1));
        Assert.That(result.TotalPlatinums, Is.EqualTo(1));
        Assert.That(result.DistinctPlatforms, Is.EqualTo(2));
    }

    [Test]
    public void TiesInCompletedYear_FallbackToCompletedAtUtcYearThenCreatedAtUtc()
    {
        // Both null CompletedYear: run B has CompletedAtUtc in 2015, run A has null CompletedAtUtc (int.MaxValue)
        // Run B (2015, Platinum, no HLTB -> 100 * 1.6 * 1.0 = 160)
        // Run A (null, MainStory, no HLTB -> 100 * 1.0 * 0.5 = 50)
        var result = PlayerProgressionCalculator.Calculate([
            new GameProgressionInput(
                Guid.CreateVersion7(),
                ["RPG"],
                null,
                null,
                null,
                [
                    new CompletedRunInput("PC", GameStatus.Completed, CompletionTier.MainStory, null, BaseTime),
                    new CompletedRunInput("PS4", GameStatus.Completed, CompletionTier.Platinum, null, BaseTime.AddDays(10), new DateTimeOffset(2015, 6, 1, 0, 0, 0, TimeSpan.Zero))
                ])
        ]);

        Assert.That(result.TotalXp, Is.EqualTo(210));
    }

    [Test]
    public void DurationRounding_TierFallbacks_AndNoHltbSeed_CalculateExactXp()
    {
        Assert.That(PlayerProgressionCalculator.RoundMinutesToHours(null), Is.Null);
        Assert.That(PlayerProgressionCalculator.RoundMinutesToHours(0), Is.Null);
        Assert.That(PlayerProgressionCalculator.RoundMinutesToHours(15), Is.EqualTo(1));
        Assert.That(PlayerProgressionCalculator.RoundMinutesToHours(90), Is.EqualTo(1));
        Assert.That(PlayerProgressionCalculator.RoundMinutesToHours(91), Is.EqualTo(2));
        Assert.That(PlayerProgressionCalculator.RoundMinutesToHours(600), Is.EqualTo(10));

        // Game 1: No HLTB -> BaseXp = 100; Tier None -> MainStory (1.0x) -> 100 XP
        // Game 2: MainStory 91m (2h -> BaseXp 92), Explorer null -> fallback MainStory; Tier Explorer (1.3x) -> 92 * 1.3 = 119.6 -> 120 XP
        // Game 3: MainStory 90m (1h -> BaseXp 86), Explorer & Completionist null -> fallback MainStory; Tier Platinum (1.6x) -> 86 * 1.6 = 137.6 -> 138 XP
        var result = PlayerProgressionCalculator.Calculate([
            new GameProgressionInput(
                Guid.CreateVersion7(),
                ["Indie"],
                null,
                null,
                null,
                [new CompletedRunInput("PC", GameStatus.Completed, CompletionTier.None, 2024, BaseTime)]),
            new GameProgressionInput(
                Guid.CreateVersion7(),
                ["Puzzle"],
                MainStoryMinutes: 91,
                ExplorerMinutes: null,
                CompletionistMinutes: null,
                [new CompletedRunInput("Switch", GameStatus.Completed, CompletionTier.Explorer, 2024, BaseTime.AddDays(1))]),
            new GameProgressionInput(
                Guid.CreateVersion7(),
                ["Plataforma"],
                MainStoryMinutes: 90,
                ExplorerMinutes: null,
                CompletionistMinutes: null,
                [new CompletedRunInput("PS5", GameStatus.Completed, CompletionTier.Platinum, 2024, BaseTime.AddDays(2))])
        ]);

        Assert.That(result.TotalXp, Is.EqualTo(100 + 120 + 138));
    }

    [Test]
    public void AntiFarmBlocking_With300Runs_HoldsAtLowestUnmetRequirement()
    {
        // 300 runs, 6 platforms, 30 platinums, but only 1 genre -> held at Noob (1/11)
        var missingGenre = PlayerProgressionCalculator.Calculate(
            BuildSyntheticGames(runs: 300, genres: 1, platforms: 6, platinums: 30));
        Assert.That(missingGenre.RankTier, Is.EqualTo(1));
        Assert.That(missingGenre.RankTitle, Is.EqualTo("Noob"));
        Assert.That(missingGenre.NextRankTitle, Is.EqualTo("Casual"));

        // 300 runs, 12 genres, 30 platinums, but only 1 platform -> held at Tryhard (3/11)
        var missingPlatform = PlayerProgressionCalculator.Calculate(
            BuildSyntheticGames(runs: 300, genres: 12, platforms: 1, platinums: 30));
        Assert.That(missingPlatform.RankTier, Is.EqualTo(3));
        Assert.That(missingPlatform.RankTitle, Is.EqualTo("Tryhard"));
        Assert.That(missingPlatform.NextRankTitle, Is.EqualTo("Cria de Lan House"));

        // 300 runs, 12 genres, 6 platforms, 0 platinums -> held at Cria de Lan House (4/11)
        var missingPlatinums = PlayerProgressionCalculator.Calculate(
            BuildSyntheticGames(runs: 300, genres: 12, platforms: 6, platinums: 0));
        Assert.That(missingPlatinums.RankTier, Is.EqualTo(4));
        Assert.That(missingPlatinums.RankTitle, Is.EqualTo("Cria de Lan House"));
        Assert.That(missingPlatinums.NextRankTitle, Is.EqualTo("Parte do Sofá"));

        // 300 runs, 12 genres, 6 platforms, 29 platinums -> held at Sem Família (10/11)
        var missingOnePlatinum = PlayerProgressionCalculator.Calculate(
            BuildSyntheticGames(runs: 300, genres: 12, platforms: 6, platinums: 29));
        Assert.That(missingOnePlatinum.RankTier, Is.EqualTo(10));
        Assert.That(missingOnePlatinum.RankTitle, Is.EqualTo("Sem Família"));
        Assert.That(missingOnePlatinum.NextRankTitle, Is.EqualTo("Fearow"));
        Assert.That(missingOnePlatinum.NextRank, Is.EqualTo(new NextRankRequirements(300, 12, 6, 30)));
    }

    [Test]
    public void GenreAndPlatformNormalization_TrimsDeduplicatesCaseInsensitivelyAndIgnoresEmpty()
    {
        var result = PlayerProgressionCalculator.Calculate([
            new GameProgressionInput(
                Guid.CreateVersion7(),
                [" rpg ", "RPG", "Ação,  Aventura , , ", "", "   "],
                null,
                null,
                null,
                [
                    new CompletedRunInput(" ps2 ", GameStatus.Completed, CompletionTier.MainStory, 2010, BaseTime),
                    new CompletedRunInput("PS2", GameStatus.Completed, CompletionTier.MainStory, 2012, BaseTime.AddDays(1)),
                    new CompletedRunInput("   ", GameStatus.Completed, CompletionTier.MainStory, 2013, BaseTime.AddDays(2))
                ]),
            new GameProgressionInput(
                Guid.CreateVersion7(),
                ["Terror", "Estratégia"],
                null,
                null,
                null,
                [new CompletedRunInput("PC", GameStatus.Playing, CompletionTier.None, null, BaseTime)])
        ]);

        Assert.That(result.DistinctGenres, Is.EqualTo(3));
        Assert.That(result.DistinctPlatforms, Is.EqualTo(1));
        Assert.That(result.TotalCompletedRuns, Is.EqualTo(3));
        Assert.That(result.TotalUniqueCompletedGames, Is.EqualTo(1));
    }

    [TestCase(1,  "Noob",              0,   0,  0,  0,  "Casual",            5,   2, 1,  0)]
    [TestCase(2,  "Casual",            5,   2,  1,  0,  "Tryhard",           15,  3, 1,  0)]
    [TestCase(3,  "Tryhard",           15,  3,  1,  0,  "Cria de Lan House", 30,  4, 2,  0)]
    [TestCase(4,  "Cria de Lan House", 30,  4,  2,  0,  "Parte do Sofá",     50,  5, 2,  1)]
    [TestCase(5,  "Parte do Sofá",     50,  5,  2,  1,  "Platinador",        75,  6, 3,  3)]
    [TestCase(6,  "Platinador",        75,  6,  3,  3,  "Anti-Backlog",      105, 7, 3,  6)]
    [TestCase(7,  "Anti-Backlog",      105, 7,  3,  6,  "Chad Gamer",        140, 8, 4, 10)]
    [TestCase(8,  "Chad Gamer",        140, 8,  4, 10,  "Viciado",           180, 9, 4, 15)]
    [TestCase(9,  "Viciado",           180, 9,  4, 15,  "Sem Família",       230, 10, 5, 22)]
    [TestCase(10, "Sem Família",       230, 10, 5, 22,  "Fearow",            300, 12, 6, 30)]
    public void AllRanks_FromNoobToSemFamilia_MatchExactThresholdsAndNextRank(
        int expectedTier,
        string expectedTitle,
        int runs,
        int genres,
        int platforms,
        int platinums,
        string expectedNextTitle,
        int nextRuns,
        int nextGenres,
        int nextPlatforms,
        int nextPlatinums)
    {
        var result = PlayerProgressionCalculator.Calculate(
            BuildSyntheticGames(runs, genres, platforms, platinums));

        Assert.That(result.RankTier, Is.EqualTo(expectedTier));
        Assert.That(result.MaxRankTier, Is.EqualTo(11));
        Assert.That(result.RankTitle, Is.EqualTo(expectedTitle));
        Assert.That(result.NextRankTitle, Is.EqualTo(expectedNextTitle));
        Assert.That(result.NextRank, Is.EqualTo(new NextRankRequirements(nextRuns, nextGenres, nextPlatforms, nextPlatinums)));
    }

    [Test]
    public void MaxRank_Fearow_HasNullNextRankTitleAndNullNextRank()
    {
        var result = PlayerProgressionCalculator.Calculate(
            BuildSyntheticGames(runs: 300, genres: 12, platforms: 6, platinums: 30));

        Assert.That(result.RankTier, Is.EqualTo(11));
        Assert.That(result.MaxRankTier, Is.EqualTo(11));
        Assert.That(result.RankTitle, Is.EqualTo("Fearow"));
        Assert.That(result.NextRankTitle, Is.Null);
        Assert.That(result.NextRank, Is.Null);
    }

    private static List<GameProgressionInput> BuildSyntheticGames(
        int runs,
        int genres,
        int platforms,
        int platinums)
    {
        var list = new List<GameProgressionInput>(runs);
        for (var i = 0; i < runs; i++)
        {
            var genreName = genres > 0 ? $"Genre-{(i % genres) + 1}" : string.Empty;
            var platformName = platforms > 0 ? $"Platform-{(i % platforms) + 1}" : string.Empty;
            var tier = i < platinums ? CompletionTier.Platinum : CompletionTier.MainStory;

            list.Add(new GameProgressionInput(
                Guid.CreateVersion7(),
                string.IsNullOrEmpty(genreName) ? [] : [genreName],
                MainStoryMinutes: 600,
                ExplorerMinutes: 900,
                CompletionistMinutes: 1200,
                Runs:
                [
                    new CompletedRunInput(
                        platformName,
                        GameStatus.Completed,
                        tier,
                        2020 + (i % 6),
                        BaseTime.AddMinutes(i))
                ]));
        }

        return list;
    }
}
