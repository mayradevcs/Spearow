using Domain.Enums;
using Domain.Services;
using NUnit.Framework;

namespace Domain.Tests;

[TestFixture]
public class PlayerArchetypeCalculatorTests
{
    private static readonly DateTimeOffset FixedNow = new(2026, 12, 17, 12, 0, 0, TimeSpan.Zero);

    [Test]
    public void BelowMinimumCompletedRuns_ReturnsCalibratingWithNullPrimaryForCompletionArchetypes()
    {
        var games = BuildCompletedGames(
            count: 2,
            slugFactory: _ => "elden-ring",
            tier: CompletionTier.Platinum,
            genresFactory: _ => ["Indie"]);

        var result = PlayerArchetypeCalculator.Calculate(games, FixedNow);

        Assert.That(result.IsCalibrating, Is.True);
        Assert.That(result.CompletedRunsCount, Is.EqualTo(2));
        Assert.That(result.MinimumCompletedRunsRequired, Is.EqualTo(3));
        Assert.That(result.Primary, Is.Null);
        Assert.That(result.Secondary, Is.Empty);
    }

    [Test]
    public void BelowMinimumCompletedRuns_StillEvaluatesShelfStateArchetypes_TuristaAndEnjoado()
    {
        var games = new List<ArchetypeGameInput>();
        for (var i = 0; i < 3; i++)
        {
            games.Add(new ArchetypeGameInput(
                Guid.CreateVersion7(),
                $"playing-{i}",
                GameStatus.Playing,
                2024,
                ["RPG"],
                null,
                1200,
                [new ArchetypeRunInput("PC", GameStatus.Playing, CompletionTier.None, null, false)],
                SessionCount: 2,
                LastSessionAtUtc: FixedNow.AddDays(-20)));
        }

        for (var i = 0; i < 5; i++)
        {
            games.Add(new ArchetypeGameInput(
                Guid.CreateVersion7(),
                $"paused-{i}",
                GameStatus.Paused,
                2023,
                ["Aventura"],
                null,
                900,
                [new ArchetypeRunInput("PS5", GameStatus.Paused, CompletionTier.None, null, false)]));
        }

        var result = PlayerArchetypeCalculator.Calculate(games, FixedNow);

        Assert.That(result.IsCalibrating, Is.True);
        Assert.That(result.Primary, Is.Not.Null);
        Assert.That(result.Primary!.Code, Is.EqualTo("turista"));
        Assert.That(result.Primary.Rarity, Is.EqualTo("incomum"));
        Assert.That(result.Primary.RarityLabel, Is.EqualTo("Incomum"));
        Assert.That(result.Primary.Reason, Is.Not.Empty);
        Assert.That(result.Secondary.Select(s => s.Code), Does.Contain("enjoado"));
        Assert.That(result.Secondary.First(s => s.Code == "enjoado").Rarity, Is.EqualTo("comum"));
    }

    [Test]
    public void Enjoado_IgnoresASinglePausedGameAmongWantToPlay()
    {
        var games = Enumerable.Range(0, 6)
            .Select(i => new ArchetypeGameInput(
                Guid.CreateVersion7(),
                $"g-{i}",
                i == 0 ? GameStatus.Paused : GameStatus.WantToPlay,
                2024,
                ["RPG"],
                null,
                600,
                []))
            .ToList();

        var result = PlayerArchetypeCalculator.Calculate(games, FixedNow);

        Assert.That(result.Primary, Is.Null);
    }

    [Test]
    public void Calibrating_UsesProfileChoicesForInitialArchetype_UntilEnoughRunsAreCompleted()
    {
        var favorite = new ArchetypeGameInput(
            Guid.CreateVersion7(),
            "elden-ring",
            GameStatus.WantToPlay,
            2022,
            ["RPG"],
            null,
            null,
            [],
            Title: "Elden Ring");
        var profile = new ArchetypeProfileInput([favorite], null, ["PC"]);

        var initial = PlayerArchetypeCalculator.Calculate([], FixedNow, profile);

        Assert.That(initial.IsCalibrating, Is.True);
        Assert.That(initial.Primary!.Code, Is.EqualTo("sadico"));
        Assert.That(initial.Primary.Rarity, Is.EqualTo("inicial"));
        Assert.That(initial.Secondary.Select(s => s.Code), Is.Empty);

        var calibrated = PlayerArchetypeCalculator.Calculate(
            BuildCompletedGames(3, i => $"g-{i}"), FixedNow, profile);

        Assert.That(calibrated.IsCalibrating, Is.False);
        Assert.That(calibrated.Primary!.Rarity, Is.Not.EqualTo("inicial"));
    }

    [TestCase("PC")]
    [TestCase("PC", "PS5", "Switch")]
    [TestCase("PC", "Emulador")]
    public void Initial_StaysEmpty_WithOneGameAndNoClearPlatformProfile(params string[] platforms)
    {
        var single = new ArchetypeGameInput(
            Guid.CreateVersion7(),
            "god-of-war",
            GameStatus.WantToPlay,
            2018,
            ["Adventure", "RPG"],
            null,
            null,
            []);

        var result = PlayerArchetypeCalculator.Calculate([single], FixedNow, new ArchetypeProfileInput([], null, platforms));

        Assert.That(result.Primary, Is.Null);
    }

    [Test]
    public void Initial_GenreNeedsTwoGamesAndNoTie()
    {
        ArchetypeGameInput Want(params string[] genres) =>
            new(Guid.CreateVersion7(), "g", GameStatus.WantToPlay, 2020, genres, null, null, []);
        var profile = new ArchetypeProfileInput([], null, []);

        var tied = PlayerArchetypeCalculator.Calculate([Want("Adventure", "RPG"), Want("Adventure", "RPG")], FixedNow, profile);
        var clear = PlayerArchetypeCalculator.Calculate([Want("Adventure", "RPG"), Want("RPG")], FixedNow, profile);

        Assert.That(tied.Primary, Is.Null);
        Assert.That(clear.Primary!.Label, Is.EqualTo("Fã de RPG"));
    }

    [Test]
    public void DeLua_IgnoresTheUnfinishedCurrentYear()
    {
        var games = BuildCompletedGames(
            20,
            i => $"g-{i}",
            completedYearFactory: i => i switch { < 9 => 2023, < 18 => 2024, 18 => 2022, _ => FixedNow.Year });
        var withoutWeakYear = games.Where((_, i) => i != 18).ToList();

        var result = PlayerArchetypeCalculator.Calculate(withoutWeakYear, FixedNow);
        var codes = new[] { result.Primary }.Concat(result.Secondary).Where(t => t is not null).Select(t => t!.Code);

        Assert.That(codes, Does.Not.Contain("de_lua"));
    }

    [Test]
    public void RarityPriority_EpicoAndRaroBeatComum_AndCapsAtOnePrimaryPlusTwoSecondary()
    {
        var games = new List<ArchetypeGameInput>();

        // 20 jogos únicos todos zerados (qualifica Zerador e Só a História em Comum)
        // 5 zeradas nos últimos 12 meses (2026) e 15 em anos anteriores (não dispara Profissional)
        // 5 deles são Elden Ring / Dark Souls (25% -> qualifica Sádico em Épico)
        // 5 deles são replays (25% -> qualifica Nostálgico em Raro)
        // Todos em PS2 (100% -> qualifica Fanboy em Raro e Retrô em Incomum)
        for (var i = 0; i < 20; i++)
        {
            var slug = i < 5 ? "dark-souls" : $"game-{i}";
            var year = i < 5 ? 2026 : 2020 + (i % 4);
            var completedAt = i < 5 ? FixedNow.AddDays(-10) : new DateTimeOffset(year, 6, 1, 0, 0, 0, TimeSpan.Zero);
            games.Add(new ArchetypeGameInput(
                Guid.CreateVersion7(),
                slug,
                GameStatus.Completed,
                2010,
                ["RPG"],
                null,
                1000,
                [
                    new ArchetypeRunInput(
                        "PS2",
                        GameStatus.Completed,
                        CompletionTier.MainStory,
                        year,
                        IsReplay: i < 5,
                        CompletedAtUtc: completedAt)
                ]));
        }

        var result = PlayerArchetypeCalculator.Calculate(games, FixedNow);

        Assert.That(result.IsCalibrating, Is.False);
        Assert.That(result.Primary, Is.Not.Null);
        Assert.That(result.Primary!.Code, Is.EqualTo("zerador"));
        Assert.That(result.Primary.Rarity, Is.EqualTo("epico"));
        Assert.That(result.Primary.RarityLabel, Is.EqualTo("Épico"));
        Assert.That(result.Secondary, Has.Count.EqualTo(2));
        Assert.That(result.Secondary.All(s => s.Rarity == "raro"), Is.True);
        Assert.That(result.Secondary.Select(s => s.Code), Does.Not.Contain("so_a_historia"));
    }

    [Test]
    public void Sadico_QualifiesByAllowlistSlugOrKeyword_AndCalculatesReason()
    {
        // 3 de 11 = 27% via allowlist + keyword
        var games = BuildCompletedGames(8, i => $"normal-{i}");
        games.Add(new ArchetypeGameInput(
            Guid.CreateVersion7(),
            "elden-ring",
            GameStatus.Completed,
            2022,
            ["RPG"],
            null,
            3000,
            [new ArchetypeRunInput("PC", GameStatus.Completed, CompletionTier.MainStory, 2024, false)]));
        games.Add(new ArchetypeGameInput(
            Guid.CreateVersion7(),
            "custom-indie-souls",
            GameStatus.Completed,
            2023,
            ["Ação"],
            null,
            1200,
            [new ArchetypeRunInput("PC", GameStatus.Completed, CompletionTier.MainStory, 2024, false)],
            Keywords: ["souls-like"]));

        games.Add(new ArchetypeGameInput(
            Guid.CreateVersion7(),
            "bloodborne",
            GameStatus.Completed,
            2015,
            ["RPG"],
            null,
            2400,
            [new ArchetypeRunInput("PS4", GameStatus.Completed, CompletionTier.MainStory, 2024, false)]));

        var result = PlayerArchetypeCalculator.Calculate(games, FixedNow);

        Assert.That(result.Primary?.Code, Is.EqualTo("sadico"));
        Assert.That(result.Primary!.Reason, Does.Contain("3 de 11"));
    }

    [Test]
    public void Nostalgico_QualifiesAtTwentyPercentReplays_AndRejectsBelow()
    {
        // 1 de 8 = 12.5% -> não qualifica
        var below = BuildCompletedGames(8, i => $"g-{i}", isReplayFactory: i => i == 0);
        var belowResult = PlayerArchetypeCalculator.Calculate(below, FixedNow);
        Assert.That(belowResult.Primary?.Code, Is.Not.EqualTo("nostalgico"));
        Assert.That(belowResult.Secondary.Select(s => s.Code), Does.Not.Contain("nostalgico"));

        // 2 de 10 = 20% -> qualifica (plataformas, gêneros e anos variados para não saturar outros Tier 2)
        string[] platforms = ["PC", "PS5", "Switch", "PS4"];
        var exact = BuildCompletedGames(
            10,
            i => $"g-{i}",
            platformFactory: i => platforms[i % platforms.Length],
            genresFactory: i => [$"Genre-{i % 4}"],
            releaseYearFactory: _ => 2022,
            completedYearFactory: _ => 2024,
            isReplayFactory: i => i < 2);
        var exactResult = PlayerArchetypeCalculator.Calculate(exact, FixedNow);
        var allTags = new[] { exactResult.Primary }.Concat(exactResult.Secondary).Where(t => t is not null).ToList();
        Assert.That(allTags.Any(t => t!.Code == "nostalgico"), Is.True);
    }

    [Test]
    public void SemFanboy_RequiresFivePlatformsAndNoPlatformAboveFortyPercent()
    {
        // 10 runs em 5 plataformas (2 cada = 20% <= 40%) -> qualifica Sem Fanboy
        string[] platforms = ["PC", "PS5", "Switch", "PS4", "3DS"];
        var balanced = BuildCompletedGames(
            10,
            i => $"g-{i}",
            platformFactory: i => platforms[i % platforms.Length],
            genresFactory: i => [$"Genre-{i % 4}"]);

        var balancedResult = PlayerArchetypeCalculator.Calculate(balanced, FixedNow);
        var balancedTags = new[] { balancedResult.Primary }.Concat(balancedResult.Secondary).Where(t => t is not null).ToList();
        Assert.That(balancedTags.Any(t => t!.Code == "sem_fanboy"), Is.True);

        // 10 runs em 5 plataformas, mas PC tem 5 (50% > 40%) -> não qualifica Sem Fanboy
        var skewed = BuildCompletedGames(
            10,
            i => $"s-{i}",
            platformFactory: i => i < 5 ? "PC" : platforms[i - 5],
            genresFactory: i => [$"Genre-{i % 4}"]);

        var skewedResult = PlayerArchetypeCalculator.Calculate(skewed, FixedNow);
        var skewedTags = new[] { skewedResult.Primary }.Concat(skewedResult.Secondary).Where(t => t is not null).ToList();
        Assert.That(skewedTags.Any(t => t!.Code == "sem_fanboy"), Is.False);
    }

    [Test]
    public void Fanboy_RequiresMinimumTenCompletedRunsAndEightyFivePercentInOnePlatform()
    {
        // 9 runs 100% PC -> abaixo do piso de 10 zeradas para Fanboy
        var nineRuns = BuildCompletedGames(9, i => $"g-{i}", platformFactory: _ => "PC");
        var nineResult = PlayerArchetypeCalculator.Calculate(nineRuns, FixedNow);
        var nineTags = new[] { nineResult.Primary }.Concat(nineResult.Secondary).Where(t => t is not null).ToList();
        Assert.That(nineTags.Any(t => t!.Code == "fanboy"), Is.False);

        // 10 runs, 9 em PS5 (90% >= 85%) -> qualifica Fanboy
        var tenRuns = BuildCompletedGames(10, i => $"g-{i}", platformFactory: i => i < 9 ? "PS5" : "PC");
        var tenResult = PlayerArchetypeCalculator.Calculate(tenRuns, FixedNow);
        var tenTags = new[] { tenResult.Primary }.Concat(tenResult.Secondary).Where(t => t is not null).ToList();
        Assert.That(tenTags.Any(t => t!.Code == "fanboy"), Is.True);
    }

    [Test]
    public void Profissional_AppliesThreshold35ForAverageAtLeastTenHours_AndThreshold50WhenAverageUnderTenHours()
    {
        // 49 jogos curtos (média 5h < 10h) no mesmo ano -> exige 50, não qualifica
        var short49 = BuildCompletedGames(
            49,
            i => $"short-{i}",
            completedYearFactory: _ => 2025,
            mainStoryMinutesFactory: _ => 300);

        var short49Result = PlayerArchetypeCalculator.Calculate(short49, FixedNow);
        Assert.That(short49Result.Primary?.Code, Is.Not.EqualTo("profissional"));

        // 50 jogos curtos no mesmo ano -> qualifica
        var short50 = BuildCompletedGames(
            50,
            i => $"short-{i}",
            completedYearFactory: _ => 2025,
            mainStoryMinutesFactory: _ => 300);

        var short50Result = PlayerArchetypeCalculator.Calculate(short50, FixedNow);
        Assert.That(short50Result.Primary?.Code, Is.EqualTo("profissional"));
        Assert.That(short50Result.Primary!.Reason, Does.Contain("5.0h"));

        // 34 jogos longos (média 15h >= 10h) no mesmo ano -> exige 35, não qualifica
        var long34 = BuildCompletedGames(
            34,
            i => $"long-{i}",
            completedYearFactory: _ => 2025,
            mainStoryMinutesFactory: _ => 900);

        var long34Result = PlayerArchetypeCalculator.Calculate(long34, FixedNow);
        Assert.That(long34Result.Primary?.Code, Is.Not.EqualTo("profissional"));

        // 35 jogos longos no mesmo ano -> qualifica
        var long35 = BuildCompletedGames(
            35,
            i => $"long-{i}",
            completedYearFactory: _ => 2025,
            mainStoryMinutesFactory: _ => 900);

        var long35Result = PlayerArchetypeCalculator.Calculate(long35, FixedNow);
        Assert.That(long35Result.Primary?.Code, Is.EqualTo("profissional"));
        Assert.That(long35Result.Primary!.Reason, Does.Contain("15.0h"));
    }

    [Test]
    public void HorrorFan_Garimpeiro_Hunter100_And_FranchiseFan_QualifyCorrectly()
    {
        var games = BuildCompletedGames(
            10,
            i => $"horror-{i}",
            tier: CompletionTier.Platinum,
            genresFactory: _ => ["Indie"],
            themesFactory: i => i < 3 ? ["Terror"] : ["Ação"],
            franchiseFactory: i => i < 4 ? "Resident Evil" : null);

        var result = PlayerArchetypeCalculator.Calculate(games, FixedNow);

        var allTags = new[] { result.Primary }.Concat(result.Secondary).Where(t => t is not null).ToList();
        Assert.That(allTags, Has.Count.EqualTo(3));
        Assert.That(result.Primary!.Code, Is.EqualTo("hunter_100"));
        Assert.That(result.Primary.Rarity, Is.EqualTo("epico"));
        Assert.That(result.Primary.RarityLabel, Is.EqualTo("Épico"));
        Assert.That(result.Secondary.All(t => t.Rarity == "raro"), Is.True);
        Assert.That(allTags.All(t => !string.IsNullOrWhiteSpace(t!.Reason)), Is.True);
    }

    [Test]
    public void Tier2Archetypes_Retro_Antenado_And_NinguemVence()
    {
        // Antenado (2024 release, 2024/2025 completion) + Retrô (múltiplas plataformas retrô para não disparar Fanboy [Raro])
        string[] retroPlatforms = ["PS2", "SNES", "GBA"];
        var games = new List<ArchetypeGameInput>();
        for (var i = 0; i < 10; i++)
        {
            var year = i switch
            {
                0 => 2022,
                1 => 2023,
                _ => 2024
            };
            games.Add(new ArchetypeGameInput(
                Guid.CreateVersion7(),
                $"retro-antenado-{i}",
                GameStatus.Completed,
                year,
                [$"Genre-{i}"],
                null,
                700,
                [new ArchetypeRunInput(retroPlatforms[i % retroPlatforms.Length], GameStatus.Completed, CompletionTier.MainStory, year, false)]));
        }

        var result = PlayerArchetypeCalculator.Calculate(games, FixedNow);
        var tags = new[] { result.Primary }.Concat(result.Secondary).Where(t => t is not null).Select(t => t!.Code).ToList();

        Assert.That(tags, Does.Contain("retro"));
        Assert.That(tags, Does.Contain("antenado"));

        // Ninguém vence: 8 de 10 zerados entre 3 e 14 anos após releaseYear
        var patientGames = BuildCompletedGames(
            10,
            i => $"patient-{i}",
            releaseYearFactory: _ => 2015,
            completedYearFactory: i => i < 8 ? 2022 : 2015);
        var patientResult = PlayerArchetypeCalculator.Calculate(patientGames, FixedNow);
        var patientTags = new[] { patientResult.Primary }.Concat(patientResult.Secondary).Where(t => t is not null).Select(t => t!.Code).ToList();
        Assert.That(patientTags, Does.Contain("ninguem_vence"));
    }

    [Test]
    public void Tier2Archetypes_ExploradorDeMundos_QualifiesWithManyDistinctGenres()
    {
        var games = BuildCompletedGames(10, i => $"explorer-{i}", genresFactory: i => [$"Genre-{i}"]);

        var result = PlayerArchetypeCalculator.Calculate(games, FixedNow);
        var tags = new[] { result.Primary }.Concat(result.Secondary).Where(t => t is not null).Select(t => t!.Code).ToList();

        Assert.That(tags, Does.Contain("explorador_mundos"));
    }

    [Test]
    public void Tier2Archetypes_DeLua_QualifiesWithSpreadOfEightAcrossThreeYears()
    {
        // 2022: 1, 2023: 1, 2024: 9 -> oscilação de 8
        var games = BuildCompletedGames(
            11,
            i => $"moody-{i}",
            completedYearFactory: i => i switch { 0 => 2022, 1 => 2023, _ => 2024 });

        var result = PlayerArchetypeCalculator.Calculate(games, FixedNow);
        var tags = new[] { result.Primary }.Concat(result.Secondary).Where(t => t is not null).Select(t => t!.Code).ToList();

        Assert.That(tags, Does.Contain("de_lua"));
    }

    [Test]
    public void RarityOrdering_IncomumBeatsComum_EvenWhenComumHasHigherScore()
    {
        // 6 de 10 em plataformas retrô (60% -> Retrô [Incomum], score 10), apenas 4 plataformas (não dispara Sem Fanboy)
        // 10 de 10 zerados em MainStory (100% -> Só a História [Comum], score 15)
        // Mesmo com score menor (10 < 15), Retrô (Incomum) deve ficar acima de Só a História (Comum).
        string[] platforms = ["PS2", "SNES", "PS2", "SNES", "PS2", "SNES", "PC", "PS5", "PC", "PS5"];
        var games = BuildCompletedGames(
            10,
            i => $"retro-{i}",
            tier: CompletionTier.MainStory,
            platformFactory: i => platforms[i],
            genresFactory: i => [$"Genre-{i % 4}"],
            releaseYearFactory: _ => 2005,
            completedYearFactory: _ => 2024);

        var result = PlayerArchetypeCalculator.Calculate(games, FixedNow);

        Assert.That(result.Primary?.Code, Is.EqualTo("retro"));
        Assert.That(result.Primary?.Rarity, Is.EqualTo("incomum"));
        Assert.That(result.Primary?.Score, Is.EqualTo(10));
        var soAHistoria = result.Secondary.FirstOrDefault(s => s.Code == "so_a_historia");
        Assert.That(soAHistoria, Is.Not.Null);
        Assert.That(soAHistoria!.Rarity, Is.EqualTo("comum"));
        Assert.That(soAHistoria.Score, Is.EqualTo(15));
    }

    private static List<ArchetypeGameInput> BuildCompletedGames(
        int count,
        Func<int, string> slugFactory,
        CompletionTier tier = CompletionTier.MainStory,
        Func<int, string>? platformFactory = null,
        Func<int, IReadOnlyList<string>>? genresFactory = null,
        Func<int, IReadOnlyList<string>?>? themesFactory = null,
        Func<int, int>? releaseYearFactory = null,
        Func<int, int?>? completedYearFactory = null,
        Func<int, int?>? mainStoryMinutesFactory = null,
        Func<int, bool>? isReplayFactory = null,
        Func<int, string?>? franchiseFactory = null)
    {
        var list = new List<ArchetypeGameInput>(count);
        for (var i = 0; i < count; i++)
        {
            var platform = platformFactory?.Invoke(i) ?? "PC";
            var genres = genresFactory?.Invoke(i) ?? ["Ação"];
            var themes = themesFactory?.Invoke(i);
            var releaseYear = releaseYearFactory?.Invoke(i) ?? 2020;
            var completedYear = completedYearFactory is not null ? completedYearFactory(i) : 2024;
            var mainStoryMinutes = mainStoryMinutesFactory is not null ? mainStoryMinutesFactory(i) : 720;
            var isReplay = isReplayFactory?.Invoke(i) ?? false;
            var franchise = franchiseFactory?.Invoke(i);

            list.Add(new ArchetypeGameInput(
                Guid.CreateVersion7(),
                slugFactory(i),
                GameStatus.Completed,
                releaseYear,
                genres,
                themes,
                mainStoryMinutes,
                [
                    new ArchetypeRunInput(
                        platform,
                        GameStatus.Completed,
                        tier,
                        completedYear,
                        isReplay,
                        FixedNow.AddDays(-30))
                ],
                Franchise: franchise));
        }

        return list;
    }
}
