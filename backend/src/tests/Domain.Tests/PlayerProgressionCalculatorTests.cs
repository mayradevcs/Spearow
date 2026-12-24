using Domain.Enums;
using Domain.Services;
using NUnit.Framework;

namespace Domain.Tests;

[TestFixture]
public class PlayerProgressionCalculatorTests
{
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
                Runs:
                [
                    new CompletedRunInput("PC", GameStatus.Playing, CompletionTier.None),
                    new CompletedRunInput("PS5", GameStatus.WantToPlay, CompletionTier.None),
                    new CompletedRunInput("Switch", GameStatus.Paused, CompletionTier.None),
                    new CompletedRunInput("Xbox", GameStatus.Dropped, CompletionTier.None)
                ])
        ]);

        Assert.That(onlyActive.RankTier, Is.EqualTo(1));
        Assert.That(onlyActive.TotalXp, Is.EqualTo(0));
        Assert.That(onlyActive.TotalCompletedRuns, Is.EqualTo(0));
        Assert.That(onlyActive.DistinctGenres, Is.EqualTo(0));
        Assert.That(onlyActive.DistinctPlatforms, Is.EqualTo(0));
    }

    [Test]
    public void TotalXp_SumsAwardedXpOfCompletedRunsOnly()
    {
        var result = PlayerProgressionCalculator.Calculate([
            new GameProgressionInput(
                Guid.CreateVersion7(),
                ["Ação", "Aventura"],
                [
                    new CompletedRunInput("PS2", GameStatus.Completed, CompletionTier.MainStory, 140),
                    new CompletedRunInput("PS2", GameStatus.Completed, CompletionTier.MainStory, 5),
                    new CompletedRunInput("PC", GameStatus.Playing, CompletionTier.None, 70)
                ])
        ]);

        Assert.That(result.TotalXp, Is.EqualTo(145));
        Assert.That(result.TotalCompletedRuns, Is.EqualTo(2));
        Assert.That(result.TotalUniqueCompletedGames, Is.EqualTo(1));
        Assert.That(result.TotalReplays, Is.EqualTo(1));
        Assert.That(result.DistinctPlatforms, Is.EqualTo(1));
        Assert.That(result.DistinctGenres, Is.EqualTo(2));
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

        Assert.That(PlayerProgressionCalculator.CalculateRunXp(CompletionTier.MainStory, null, null, null), Is.EqualTo(100));
        Assert.That(PlayerProgressionCalculator.CalculateRunXp(CompletionTier.Explorer, 91, null, null), Is.EqualTo(120));
        Assert.That(PlayerProgressionCalculator.CalculateRunXp(CompletionTier.Platinum, 90, null, null), Is.EqualTo(138));
        Assert.That(PlayerProgressionCalculator.CalculateRunXp(CompletionTier.Platinum, 600, 900, 1200, 0.5m), Is.EqualTo(160));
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
                [
                    new CompletedRunInput(" ps2 ", GameStatus.Completed, CompletionTier.MainStory),
                    new CompletedRunInput("PS2", GameStatus.Completed, CompletionTier.MainStory),
                    new CompletedRunInput("   ", GameStatus.Completed, CompletionTier.MainStory)
                ]),
            new GameProgressionInput(
                Guid.CreateVersion7(),
                ["Terror", "Estratégia"],
                [new CompletedRunInput("PC", GameStatus.Playing, CompletionTier.None)])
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
                [new CompletedRunInput(platformName, GameStatus.Completed, tier)]));
        }

        return list;
    }
}
