using Domain.Enums;

namespace Domain.Services;

public sealed record ArchetypeRunInput(
    string Platform,
    GameStatus Status,
    CompletionTier CompletionTier,
    int? CompletedYear,
    bool IsReplay,
    DateTimeOffset? CompletedAtUtc = null);

public sealed record ArchetypeGameInput(
    Guid GameId,
    string Slug,
    GameStatus CurrentStatus,
    int ReleaseYear,
    IReadOnlyList<string>? Genres,
    IReadOnlyList<string>? Themes,
    int? MainStoryMinutes,
    IReadOnlyList<ArchetypeRunInput>? Runs,
    int SessionCount = 0,
    DateTimeOffset? LastSessionAtUtc = null,
    IReadOnlyList<string>? Keywords = null,
    string? Franchise = null,
    string? Collection = null,
    string? Title = null,
    string? CoverUrl = null,
    string? Platform = null);

public sealed record PlayerArchetypeExampleGame(
    Guid GameId,
    string Title,
    string? CoverUrl,
    string Status);

public sealed record PlayerArchetypeTag(
    string Code,
    string Label,
    string Rarity,
    string RarityLabel,
    double Score,
    string Reason,
    IReadOnlyList<PlayerArchetypeExampleGame>? ExampleGames = null);

public sealed record PlayerArchetypeSummary(
    PlayerArchetypeTag? Primary,
    IReadOnlyList<PlayerArchetypeTag> Secondary,
    bool IsCalibrating,
    int CompletedRunsCount,
    int MinimumCompletedRunsRequired);

public static class PlayerArchetypeCalculator
{
    public const int MinimumCompletedRuns = 8;

    private static readonly HashSet<string> SoulslikeSlugs = new(StringComparer.OrdinalIgnoreCase)
    {
        "demons-souls",
        "dark-souls",
        "dark-souls-remastered",
        "dark-souls-ii",
        "dark-souls-ii-scholar-of-the-first-sin",
        "dark-souls-iii",
        "bloodborne",
        "sekiro-shadows-die-twice",
        "elden-ring",
        "nioh",
        "nioh-2",
        "lies-of-p",
        "lords-of-the-fallen",
        "the-lords-of-the-fallen",
        "mortal-shell",
        "the-surge",
        "the-surge-2",
        "code-vein",
        "wo-long-fallen-dynasty",
        "thymesia",
        "steelrising",
        "salt-and-sanctuary",
        "remnant-from-the-ashes",
        "remnant-ii",
        "another-crabs-treasure",
        "black-myth-wukong",
        "the-first-berserker-khazan"
    };

    private static readonly HashSet<string> SoulslikeKeywords = new(StringComparer.OrdinalIgnoreCase)
    {
        "souls-like",
        "soulslike",
        "soulsborne"
    };

    private static readonly HashSet<string> HorrorThemes = new(StringComparer.OrdinalIgnoreCase)
    {
        "Horror",
        "Terror",
        "Survival",
        "Sobrevivência",
        "Sobrevivencia",
        "Survival Horror",
        "Terror de Sobrevivência"
    };

    private static readonly HashSet<string> RetroPlatforms = new(StringComparer.OrdinalIgnoreCase)
    {
        "Retrô",
        "Retro",
        "Emulador",
        "Emulator",
        "PS1",
        "PlayStation",
        "PlayStation 1",
        "PS2",
        "PlayStation 2",
        "PSP",
        "PlayStation Portable",
        "PS Vita",
        "PlayStation Vita",
        "NES",
        "SNES",
        "Super Nintendo",
        "N64",
        "Nintendo 64",
        "GameCube",
        "Wii",
        "GB",
        "Game Boy",
        "GBC",
        "Game Boy Color",
        "GBA",
        "Game Boy Advance",
        "DS",
        "Nintendo DS",
        "3DS",
        "Nintendo 3DS",
        "Master System",
        "Mega Drive",
        "Genesis",
        "Sega Genesis",
        "Saturn",
        "Dreamcast",
        "Arcade",
        "Neo Geo",
        "Neo Geo AES",
        "Atari",
        "Atari 2600",
        "R36S",
        "G2",
        "Miyoo Mini",
        "Anbernic",
        "Retroid",
        "Trimui",
        "Xbox",
        "Xbox Original"
    };

    private static readonly Dictionary<string, (string Rarity, string Label, int Rank)> RarityByCode =
        new(StringComparer.Ordinal)
        {
            // Épico
            ["sadico"] = ("epico", "Épico", 0),
            ["hunter_100"] = ("epico", "Épico", 0),
            ["profissional"] = ("epico", "Épico", 0),

            // Raro
            ["horror_fan"] = ("raro", "Raro", 1),
            ["franchise_fan"] = ("raro", "Raro", 1),
            ["garimpeiro"] = ("raro", "Raro", 1),
            ["nostalgico"] = ("raro", "Raro", 1),
            ["fanboy"] = ("raro", "Raro", 1),

            // Incomum
            ["retro"] = ("incomum", "Incomum", 2),
            ["sem_fanboy"] = ("incomum", "Incomum", 2),
            ["explorador_mundos"] = ("incomum", "Incomum", 2),
            ["genre_fan"] = ("incomum", "Incomum", 2),
            ["antenado"] = ("incomum", "Incomum", 2),
            ["de_lua"] = ("incomum", "Incomum", 2),
            ["turista"] = ("incomum", "Incomum", 2),

            // Comum
            ["so_a_historia"] = ("comum", "Comum", 3),
            ["zerador"] = ("comum", "Comum", 3),
            ["ninguem_vence"] = ("comum", "Comum", 3),
            ["enjoado"] = ("comum", "Comum", 3),
        };

    private static int GetRarityRank(string rarity) => rarity switch
    {
        "epico" => 0,
        "raro" => 1,
        "incomum" => 2,
        _ => 3
    };

    private static PlayerArchetypeTag CreateTag(
        string code,
        string label,
        double score,
        string reason,
        IReadOnlyList<PlayerArchetypeExampleGame>? exampleGames = null)
    {
        var (rarity, rarityLabel, _) = RarityByCode[code];
        return new PlayerArchetypeTag(
            Code: code,
            Label: label,
            Rarity: rarity,
            RarityLabel: rarityLabel,
            Score: score,
            Reason: reason,
            ExampleGames: exampleGames);
    }

    public static PlayerArchetypeSummary Calculate(
        IEnumerable<ArchetypeGameInput>? games,
        DateTimeOffset? nowUtc = null)
    {
        var effectiveNow = nowUtc ?? DateTimeOffset.UtcNow;
        var gameList = games?.Where(g => g is not null).ToList() ?? [];

        var completedRuns = new List<(ArchetypeGameInput Game, ArchetypeRunInput Run)>();
        foreach (var game in gameList)
        {
            if (game.Runs is null)
            {
                continue;
            }

            foreach (var run in game.Runs)
            {
                if (run is not null && run.Status == GameStatus.Completed)
                {
                    completedRuns.Add((game, run));
                }
            }
        }

        var totalCompletedRuns = completedRuns.Count;
        var isCalibrating = totalCompletedRuns < MinimumCompletedRuns;
        var qualified = new List<PlayerArchetypeTag>();

        EvaluateShelfStateArchetypes(gameList, effectiveNow, qualified);

        if (!isCalibrating)
        {
            EvaluateCompletedRunArchetypes(gameList, completedRuns, effectiveNow, qualified);
        }

        var ordered = qualified
            .OrderBy(t => GetRarityRank(t.Rarity))
            .ThenByDescending(t => t.Score)
            .ThenBy(t => t.Code, StringComparer.Ordinal)
            .ToList();

        var primary = ordered.FirstOrDefault();
        var secondary = ordered.Skip(1).Take(2).ToList();

        return new PlayerArchetypeSummary(
            Primary: primary,
            Secondary: secondary,
            IsCalibrating: isCalibrating,
            CompletedRunsCount: totalCompletedRuns,
            MinimumCompletedRunsRequired: MinimumCompletedRuns);
    }

    private static void EvaluateShelfStateArchetypes(
        IReadOnlyList<ArchetypeGameInput> gameList,
        DateTimeOffset effectiveNow,
        List<PlayerArchetypeTag> qualified)
    {
        // #16 Turista (Tier 3)
        var touristGames = gameList.Where(g =>
            g.CurrentStatus == GameStatus.Playing &&
            g.SessionCount > 0 &&
            g.LastSessionAtUtc.HasValue &&
            (effectiveNow - g.LastSessionAtUtc.Value) > TimeSpan.FromDays(14)).ToList();
        var touristCount = touristGames.Count;

        if (touristCount >= 3)
        {
            var score = RoundScore((touristCount - 3) * 10.0);
            qualified.Add(CreateTag(
                code: "turista",
                label: "Turista",
                score: score,
                reason: $"{touristCount} jogos em Jogando Agora com sessões registradas estão sem atividade há mais de 14 dias.",
                exampleGames: BuildExampleGames(touristGames)));
        }

        // #17 Enjoado (Tier 3)
        var totalShelfGames = gameList.Count;
        if (totalShelfGames >= 6)
        {
            var pausedOrDroppedGames = gameList.Where(g =>
                g.CurrentStatus is GameStatus.Paused or GameStatus.Dropped).ToList();
            var pausedOrDropped = pausedOrDroppedGames.Count;
            var playingOrCompleted = gameList.Count(g =>
                g.CurrentStatus is GameStatus.Playing or GameStatus.Completed);

            var ratio = (double)pausedOrDropped / totalShelfGames;
            if (ratio >= 0.40 || pausedOrDropped > playingOrCompleted)
            {
                var score = RoundScore(Math.Max(
                    (ratio - 0.40) * 100.0,
                    (pausedOrDropped - playingOrCompleted) * 5.0));

                qualified.Add(CreateTag(
                    code: "enjoado",
                    label: "Enjoado",
                    score: score,
                    reason: $"{pausedOrDropped} de {totalShelfGames} jogos na estante ({FormatPct(ratio)}%) estão Pausados ou Abandonados (vs. {playingOrCompleted} Jogando/Zerados).",
                    exampleGames: BuildExampleGames(pausedOrDroppedGames)));
            }
        }
    }

    private static void EvaluateCompletedRunArchetypes(
        IReadOnlyList<ArchetypeGameInput> gameList,
        IReadOnlyList<(ArchetypeGameInput Game, ArchetypeRunInput Run)> completedRuns,
        DateTimeOffset effectiveNow,
        List<PlayerArchetypeTag> qualified)
    {
        var total = completedRuns.Count;
        var playedGames = gameList
            .Where(g => g.CurrentStatus != GameStatus.WantToPlay)
            .ToList();
        var playedTotal = playedGames.Count;

        // #1 Sádico (Tier 1) — Escopo: Jogados
        if (playedTotal > 0)
        {
            var sadicoGames = playedGames.Where(IsSoulslike).ToList();
            var sadicoCount = sadicoGames.Count;
            var sadicoRatio = (double)sadicoCount / playedTotal;
            if (sadicoCount >= 5 || sadicoRatio >= 0.20)
            {
                var score = RoundScore(Math.Max(
                    (sadicoRatio - 0.20) * 100.0,
                    (sadicoCount - 5) * 5.0));

                qualified.Add(CreateTag(
                    code: "sadico",
                    label: "Sádico",
                    score: score,
                    reason: $"{sadicoCount} de {playedTotal} jogos jogados ({FormatPct(sadicoRatio)}%) são Soulslikes.",
                    exampleGames: BuildExampleGames(sadicoGames)));
            }

            // #2 What is your favorite horror movie? (Tier 1) — Escopo: Jogados
            var horrorGames = playedGames.Where(IsHorrorGame).ToList();
            var horrorCount = horrorGames.Count;
            var horrorRatio = (double)horrorCount / playedTotal;
            if (horrorRatio >= 0.25 || horrorCount >= 5)
            {
                var score = RoundScore(Math.Max(
                    (horrorRatio - 0.25) * 100.0,
                    (horrorCount - 5) * 5.0));

                qualified.Add(CreateTag(
                    code: "horror_fan",
                    label: "What is your favorite horror movie?",
                    score: score,
                    reason: $"{horrorCount} de {playedTotal} jogos jogados ({FormatPct(horrorRatio)}%) são de Terror/Sobrevivência.",
                    exampleGames: BuildExampleGames(horrorGames)));
            }
        }

        // #3 Caçador de 100% (Tier 1) — Escopo: Zerados
        var platinumPairs = completedRuns.Where(x => x.Run.CompletionTier == CompletionTier.Platinum).ToList();
        var platinumRuns = platinumPairs.Count;
        var platinumRatio = (double)platinumRuns / total;
        if (platinumRatio >= 0.35)
        {
            qualified.Add(CreateTag(
                code: "hunter_100",
                label: "Caçador de 100%",
                score: RoundScore((platinumRatio - 0.35) * 100.0),
                reason: $"{platinumRuns} de {total} zerados ({FormatPct(platinumRatio)}%) foram concluídos em 100% (Platina).",
                exampleGames: BuildExampleGames(platinumPairs.Select(x => x.Game))));
        }

        // #4 Garimpeiro (Tier 1) — Escopo: Jogados
        if (playedTotal > 0)
        {
            var indieGames = playedGames.Where(IsIndieGame).ToList();
            var indieCount = indieGames.Count;
            var indieRatio = (double)indieCount / playedTotal;
            if (indieRatio >= 0.40)
            {
                qualified.Add(CreateTag(
                    code: "garimpeiro",
                    label: "Garimpeiro",
                    score: RoundScore((indieRatio - 0.40) * 100.0),
                    reason: $"{indieCount} de {playedTotal} jogos jogados ({FormatPct(indieRatio)}%) são jogos Indie.",
                    exampleGames: BuildExampleGames(indieGames)));
            }
        }

        // #5 Profissional (Tier 1) — Escopo: Zerados
        EvaluateProfissional(completedRuns, qualified);

        // #6 Fã de Franquia (Tier 1) — Escopo: Jogados
        if (playedTotal > 0)
        {
            EvaluateFranchiseFan(playedGames, qualified);
        }

        // #7 Nostálgico (Tier 2) — Escopo: Zerados
        var replayPairs = completedRuns.Where(x => x.Run.IsReplay).ToList();
        var replayRuns = replayPairs.Count;
        var replayRatio = (double)replayRuns / total;
        if (replayRatio >= 0.20)
        {
            qualified.Add(CreateTag(
                code: "nostalgico",
                label: "Nostálgico",
                score: RoundScore((replayRatio - 0.20) * 100.0),
                reason: $"{replayRuns} de {total} zerados ({FormatPct(replayRatio)}%) são replays de campanhas.",
                exampleGames: BuildExampleGames(replayPairs.Select(x => x.Game))));
        }

        // #8 Retrô (Tier 2) — Escopo: Jogados
        if (playedTotal > 0)
        {
            var retroGames = playedGames.Where(g => GetGamePlatforms(g).Any(IsRetroPlatform)).ToList();
            var retroCount = retroGames.Count;
            var retroRatio = (double)retroCount / playedTotal;
            if (retroRatio >= 0.50)
            {
                qualified.Add(CreateTag(
                    code: "retro",
                    label: "Retrô",
                    score: RoundScore((retroRatio - 0.50) * 100.0),
                    reason: $"{retroCount} de {playedTotal} jogos jogados ({FormatPct(retroRatio)}%) foram em plataformas clássicas ou emuladores.",
                    exampleGames: BuildExampleGames(retroGames)));
            }

            // #9 Sem Fanboy & #10 Fanboy (Tier 2) — Escopo: Jogados
            EvaluatePlatformDistribution(playedGames, qualified);

            // #11 Explorador de Mundos & #12 Fã de {Gênero} (Tier 2) — Escopo: Jogados
            EvaluateGenreDistribution(playedGames, qualified);
        }

        // #13 Antenado & #14 Ninguém vence (Tier 2)
        EvaluateReleaseGapArchetypes(completedRuns, total, qualified);

        // #15 De Lua (Tier 2)
        EvaluateDeLua(completedRuns, qualified);

        // #18 Zerador (Tier 3)
        EvaluateZerador(gameList, completedRuns, effectiveNow, qualified);

        // #19 Só a História (Tier 3)
        var mainStoryPairs = completedRuns.Where(x => x.Run.CompletionTier == CompletionTier.MainStory).ToList();
        var mainStoryRuns = mainStoryPairs.Count;
        var mainStoryRatio = (double)mainStoryRuns / total;
        if (mainStoryRatio >= 0.85)
        {
            qualified.Add(CreateTag(
                code: "so_a_historia",
                label: "Só a História",
                score: RoundScore((mainStoryRatio - 0.85) * 100.0),
                reason: $"{mainStoryRuns} de {total} zerados ({FormatPct(mainStoryRatio)}%) foram registradas no tier História Principal.",
                exampleGames: BuildExampleGames(mainStoryPairs.Select(x => x.Game))));
        }
    }

    private static void EvaluateProfissional(
        IReadOnlyList<(ArchetypeGameInput Game, ArchetypeRunInput Run)> completedRuns,
        List<PlayerArchetypeTag> qualified)
    {
        var byYear = completedRuns
            .Where(x => x.Run.CompletedYear.HasValue)
            .GroupBy(x => x.Run.CompletedYear!.Value);

        (int Year, int Count, int Required, double? AvgMinutes)? best = null;

        foreach (var group in byYear)
        {
            var count = group.Count();
            var durations = group
                .Select(x => x.Game.MainStoryMinutes)
                .Where(m => m is > 0)
                .Select(m => (double)m!.Value)
                .ToList();

            double? avgMinutes = durations.Count > 0 ? durations.Average() : null;
            var required = avgMinutes.HasValue && avgMinutes.Value < 600.0 ? 20 : 15;

            if (count < required)
            {
                continue;
            }

            if (best is null ||
                (count - required) > (best.Value.Count - best.Value.Required) ||
                ((count - required) == (best.Value.Count - best.Value.Required) && count > best.Value.Count) ||
                ((count - required) == (best.Value.Count - best.Value.Required) && count == best.Value.Count && group.Key > best.Value.Year))
            {
                best = (group.Key, count, required, avgMinutes);
            }
        }

        if (best.HasValue)
        {
            var avgLabel = best.Value.AvgMinutes.HasValue
                ? $" (média de {(best.Value.AvgMinutes.Value / 60.0):0.1}h, corte de {best.Value.Required})"
                : string.Empty;

            var yearGames = completedRuns
                .Where(x => x.Run.CompletedYear == best.Value.Year)
                .Select(x => x.Game);

            qualified.Add(CreateTag(
                code: "profissional",
                label: "Profissional",
                score: RoundScore((best.Value.Count - best.Value.Required) * 5.0),
                reason: $"{best.Value.Count} jogos zerados em {best.Value.Year}{avgLabel}.",
                exampleGames: BuildExampleGames(yearGames)));
        }
    }

    private static void EvaluateFranchiseFan(
        IReadOnlyList<ArchetypeGameInput> playedGames,
        List<PlayerArchetypeTag> qualified)
    {
        var playedTotal = playedGames.Count;
        var withFranchise = playedGames
            .Select(game => new
            {
                Game = game,
                Franchise = !string.IsNullOrWhiteSpace(game.Franchise)
                    ? game.Franchise.Trim()
                    : game.Collection?.Trim()
            })
            .Where(x => !string.IsNullOrWhiteSpace(x.Franchise))
            .ToList();

        if (withFranchise.Count == 0)
        {
            return;
        }

        var best = withFranchise
            .GroupBy(x => x.Franchise!, StringComparer.OrdinalIgnoreCase)
            .Select(g => new
            {
                Name = g.First().Franchise!,
                Games = g.Select(x => x.Game).ToList(),
                Count = g.Count(),
                Ratio = (double)g.Count() / playedTotal
            })
            .Where(x => x.Ratio >= 0.25 && x.Count >= 4)
            .OrderByDescending(x => x.Ratio)
            .ThenByDescending(x => x.Count)
            .FirstOrDefault();

        if (best is not null)
        {
            qualified.Add(CreateTag(
                code: "franchise_fan",
                label: "Fã de Franquia",
                score: RoundScore((best.Ratio - 0.25) * 100.0),
                reason: $"{best.Count} de {playedTotal} jogos jogados ({FormatPct(best.Ratio)}%) pertencem à franquia {best.Name}.",
                exampleGames: BuildExampleGames(best.Games)));
        }
    }

    private static void EvaluatePlatformDistribution(
        IReadOnlyList<ArchetypeGameInput> playedGames,
        List<PlayerArchetypeTag> qualified)
    {
        var playedTotal = playedGames.Count;
        var gamesByPlatform = new Dictionary<string, (string Display, List<ArchetypeGameInput> Games)>(StringComparer.OrdinalIgnoreCase);

        foreach (var game in playedGames)
        {
            foreach (var platform in GetGamePlatforms(game))
            {
                if (gamesByPlatform.TryGetValue(platform, out var current))
                {
                    current.Games.Add(game);
                }
                else
                {
                    gamesByPlatform[platform] = (platform, [game]);
                }
            }
        }

        if (gamesByPlatform.Count == 0)
        {
            return;
        }

        var platformCounts = gamesByPlatform.Values
            .Select(x => new
            {
                Platform = x.Display,
                x.Games,
                Count = x.Games.Count,
                Share = (double)x.Games.Count / playedTotal
            })
            .OrderByDescending(x => x.Count)
            .ThenBy(x => x.Platform, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var top = platformCounts[0];

        // #9 Sem Fanboy (Tier 2)
        if (platformCounts.Count >= 5 && top.Share <= 0.40)
        {
            var score = RoundScore(((0.40 - top.Share) * 100.0) + ((platformCounts.Count - 5) * 5.0));
            qualified.Add(CreateTag(
                code: "sem_fanboy",
                label: "Sem Fanboy",
                score: score,
                reason: $"{playedTotal} jogos jogados distribuídos em {platformCounts.Count} plataformas únicas; a mais usada ({top.Platform}) concentra {FormatPct(top.Share)}%.",
                exampleGames: BuildExampleGames(playedGames)));
        }

        // #10 Fanboy (Tier 2)
        if (playedTotal >= 10 && top.Share >= 0.85)
        {
            qualified.Add(CreateTag(
                code: "fanboy",
                label: "Fanboy",
                score: RoundScore((top.Share - 0.85) * 100.0),
                reason: $"{top.Count} de {playedTotal} jogos jogados ({FormatPct(top.Share)}%) foram no(a) {top.Platform}.",
                exampleGames: BuildExampleGames(top.Games)));
        }
    }

    private static void EvaluateGenreDistribution(
        IReadOnlyList<ArchetypeGameInput> playedGames,
        List<PlayerArchetypeTag> qualified)
    {
        var playedTotal = playedGames.Count;
        var genreCounts = new Dictionary<string, (string Display, List<ArchetypeGameInput> Games)>(StringComparer.OrdinalIgnoreCase);

        foreach (var game in playedGames)
        {
            var normalizedGenres = NormalizeTokens(game.Genres);
            foreach (var genre in normalizedGenres)
            {
                if (genreCounts.TryGetValue(genre, out var current))
                {
                    current.Games.Add(game);
                }
                else
                {
                    genreCounts[genre] = (genre, [game]);
                }
            }
        }

        if (genreCounts.Count == 0)
        {
            return;
        }

        var orderedGenres = genreCounts.Values
            .Select(x => new
            {
                x.Display,
                x.Games,
                Count = x.Games.Count,
                Share = (double)x.Games.Count / playedTotal
            })
            .OrderByDescending(x => x.Count)
            .ThenBy(x => x.Display, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var maxGenre = orderedGenres[0];

        // #11 Explorador de Mundos (Tier 2)
        if (orderedGenres.Count >= 8 && maxGenre.Share <= 0.30)
        {
            var score = RoundScore(((0.30 - maxGenre.Share) * 100.0) + ((orderedGenres.Count - 8) * 4.0));
            qualified.Add(CreateTag(
                code: "explorador_mundos",
                label: "Explorador de Mundos",
                score: score,
                reason: $"{orderedGenres.Count} gêneros únicos em {playedTotal} jogos jogados; nenhum ultrapassa {FormatPct(maxGenre.Share)}% ({maxGenre.Display}).",
                exampleGames: BuildExampleGames(playedGames)));
        }

        // #12 Fã de {Gênero} (Tier 2) — exclui "Indie" (coberto por Garimpeiro no Tier 1)
        var topGenre = orderedGenres
            .FirstOrDefault(g => !string.Equals(g.Display, "Indie", StringComparison.OrdinalIgnoreCase) && g.Share >= 0.45);

        if (topGenre is not null)
        {
            qualified.Add(CreateTag(
                code: "genre_fan",
                label: $"Fã de {topGenre.Display}",
                score: RoundScore((topGenre.Share - 0.45) * 100.0),
                reason: $"{topGenre.Count} de {playedTotal} jogos jogados ({FormatPct(topGenre.Share)}%) têm o gênero {topGenre.Display}.",
                exampleGames: BuildExampleGames(topGenre.Games)));
        }
    }

    private static void EvaluateReleaseGapArchetypes(
        IReadOnlyList<(ArchetypeGameInput Game, ArchetypeRunInput Run)> completedRuns,
        int total,
        List<PlayerArchetypeTag> qualified)
    {
        var antenadoGames = new List<ArchetypeGameInput>();
        var ninguemVenceGames = new List<ArchetypeGameInput>();

        foreach (var (game, run) in completedRuns)
        {
            if (!run.CompletedYear.HasValue || game.ReleaseYear <= 0)
            {
                continue;
            }

            var diff = run.CompletedYear.Value - game.ReleaseYear;
            if (diff is >= 0 and <= 1)
            {
                antenadoGames.Add(game);
            }

            if (diff is >= 3 and <= 14)
            {
                ninguemVenceGames.Add(game);
            }
        }

        // #13 Antenado (Tier 2)
        var antenadoRatio = (double)antenadoGames.Count / total;
        if (antenadoRatio >= 0.40)
        {
            qualified.Add(CreateTag(
                code: "antenado",
                label: "Antenado",
                score: RoundScore((antenadoRatio - 0.40) * 100.0),
                reason: $"{antenadoGames.Count} de {total} zerados ({FormatPct(antenadoRatio)}%) foram concluídos no lançamento ou até 1 ano depois.",
                exampleGames: BuildExampleGames(antenadoGames)));
        }

        // #14 Ninguém vence (Tier 2)
        var ninguemVenceRatio = (double)ninguemVenceGames.Count / total;
        if (ninguemVenceRatio >= 0.60)
        {
            qualified.Add(CreateTag(
                code: "ninguem_vence",
                label: "Ninguém vence",
                score: RoundScore((ninguemVenceRatio - 0.60) * 100.0),
                reason: $"{ninguemVenceGames.Count} de {total} zerados ({FormatPct(ninguemVenceRatio)}%) aconteceram entre 3 e 14 anos após o lançamento.",
                exampleGames: BuildExampleGames(ninguemVenceGames)));
        }
    }

    private static void EvaluateDeLua(
        IReadOnlyList<(ArchetypeGameInput Game, ArchetypeRunInput Run)> completedRuns,
        List<PlayerArchetypeTag> qualified)
    {
        var yearCounts = completedRuns
            .Where(x => x.Run.CompletedYear.HasValue)
            .GroupBy(x => x.Run.CompletedYear!.Value)
            .Select(g => new { Year = g.Key, Count = g.Count() })
            .ToList();

        if (yearCounts.Count < 3)
        {
            return;
        }

        var max = yearCounts.OrderByDescending(x => x.Count).ThenByDescending(x => x.Year).First();
        var min = yearCounts.OrderBy(x => x.Count).ThenBy(x => x.Year).First();
        var spread = max.Count - min.Count;

        if (spread >= 8)
        {
            var peakGames = completedRuns
                .Where(x => x.Run.CompletedYear == max.Year)
                .Select(x => x.Game);

            qualified.Add(CreateTag(
                code: "de_lua",
                label: "De Lua",
                score: RoundScore((spread - 8) * 4.0),
                reason: $"Oscilação de {spread} zerados entre seu pico ({max.Year}: {max.Count}) e sua menor marca ({min.Year}: {min.Count}) em {yearCounts.Count} anos ativos.",
                exampleGames: BuildExampleGames(peakGames)));
        }
    }

    private static void EvaluateZerador(
        IReadOnlyList<ArchetypeGameInput> gameList,
        IReadOnlyList<(ArchetypeGameInput Game, ArchetypeRunInput Run)> completedRuns,
        DateTimeOffset effectiveNow,
        List<PlayerArchetypeTag> qualified)
    {
        var totalUniqueGames = gameList.Count;
        if (totalUniqueGames < 20)
        {
            return;
        }

        var completedUniqueGames = gameList.Count(g =>
            g.CurrentStatus == GameStatus.Completed ||
            (g.Runs?.Any(r => r is not null && r.Status == GameStatus.Completed) ?? false));

        var completedUniqueRatio = (double)completedUniqueGames / totalUniqueGames;
        if (completedUniqueRatio < 0.85)
        {
            return;
        }

        var pausedOrDropped = gameList.Count(g =>
            g.CurrentStatus is GameStatus.Paused or GameStatus.Dropped);
        var pausedOrDroppedRatio = (double)pausedOrDropped / totalUniqueGames;
        if (pausedOrDroppedRatio > 0.15)
        {
            return;
        }

        var cutoffUtc = effectiveNow.AddMonths(-12);
        var recentCompletedRuns = completedRuns.Count(x => IsWithinLast12Months(x.Run, cutoffUtc, effectiveNow));
        if (recentCompletedRuns < 5)
        {
            return;
        }

        var score = RoundScore(
            ((completedUniqueRatio - 0.85) * 100.0) +
            Math.Min(15.0, (recentCompletedRuns - 5) * 2.0));

        qualified.Add(CreateTag(
            code: "zerador",
            label: "Zerador",
            score: score,
            reason: $"{completedUniqueGames} de {totalUniqueGames} jogos da estante ({FormatPct(completedUniqueRatio)}%) zerados, {recentCompletedRuns} zerados nos últimos 12 meses e apenas {FormatPct(pausedOrDroppedRatio)}% pausados/abandonados.",
            exampleGames: BuildExampleGames(completedRuns.Select(x => x.Game))));
    }

    private static bool IsWithinLast12Months(
        ArchetypeRunInput run,
        DateTimeOffset cutoffUtc,
        DateTimeOffset effectiveNow)
    {
        if (run.CompletedAtUtc.HasValue)
        {
            if (run.CompletedAtUtc.Value < cutoffUtc)
            {
                return false;
            }

            if (run.CompletedYear.HasValue && run.CompletedYear.Value < effectiveNow.Year - 1)
            {
                return false;
            }

            return true;
        }

        return run.CompletedYear.HasValue && run.CompletedYear.Value >= effectiveNow.Year - 1;
    }

    private static bool IsSoulslike(ArchetypeGameInput game)
    {
        if (!string.IsNullOrWhiteSpace(game.Slug) && SoulslikeSlugs.Contains(game.Slug.Trim()))
        {
            return true;
        }

        return NormalizeTokens(game.Keywords).Any(SoulslikeKeywords.Contains) ||
               NormalizeTokens(game.Genres).Any(SoulslikeKeywords.Contains) ||
               NormalizeTokens(game.Themes).Any(SoulslikeKeywords.Contains);
    }

    private static bool IsHorrorGame(ArchetypeGameInput game) =>
        NormalizeTokens(game.Themes).Any(HorrorThemes.Contains) ||
        NormalizeTokens(game.Genres).Any(HorrorThemes.Contains);

    private static bool IsIndieGame(ArchetypeGameInput game) =>
        NormalizeTokens(game.Genres).Any(t => string.Equals(t, "Indie", StringComparison.OrdinalIgnoreCase)) ||
        NormalizeTokens(game.Themes).Any(t => string.Equals(t, "Indie", StringComparison.OrdinalIgnoreCase)) ||
        NormalizeTokens(game.Keywords).Any(t => string.Equals(t, "Indie", StringComparison.OrdinalIgnoreCase));

    private static bool IsRetroPlatform(string? platform)
    {
        var trimmed = platform?.Trim();
        if (string.IsNullOrWhiteSpace(trimmed))
        {
            return false;
        }

        if (RetroPlatforms.Contains(trimmed))
        {
            return true;
        }

        return trimmed.Contains("emulador", StringComparison.OrdinalIgnoreCase) ||
               trimmed.Contains("retro", StringComparison.OrdinalIgnoreCase) ||
               trimmed.Contains("retrô", StringComparison.OrdinalIgnoreCase);
    }

    private static List<string> NormalizeTokens(IReadOnlyList<string>? values)
    {
        if (values is null || values.Count == 0)
        {
            return [];
        }

        var result = new List<string>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var raw in values)
        {
            if (string.IsNullOrWhiteSpace(raw))
            {
                continue;
            }

            var tokens = raw.Split(',', StringSplitOptions.RemoveEmptyEntries);
            foreach (var token in tokens)
            {
                var trimmed = token.Trim();
                if (!string.IsNullOrWhiteSpace(trimmed) && seen.Add(trimmed))
                {
                    result.Add(trimmed);
                }
            }
        }

        return result;
    }

    private static IReadOnlyList<string> GetGamePlatforms(ArchetypeGameInput game)
    {
        var fromRuns = (game.Runs ?? [])
            .Where(r => r is not null && !string.IsNullOrWhiteSpace(r.Platform))
            .Select(r => r.Platform.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        if (fromRuns.Count > 0)
        {
            return fromRuns;
        }

        return !string.IsNullOrWhiteSpace(game.Platform)
            ? [game.Platform.Trim()]
            : [];
    }

    private static IReadOnlyList<PlayerArchetypeExampleGame> BuildExampleGames(
        IEnumerable<ArchetypeGameInput> games,
        int maxCount = 4)
    {
        return games
            .Where(g => !string.IsNullOrWhiteSpace(g.Title))
            .GroupBy(g => g.GameId)
            .Select(g => g.First())
            .OrderBy(g => g.CurrentStatus switch
            {
                GameStatus.Playing => 0,
                GameStatus.Completed => 1,
                GameStatus.Paused => 2,
                _ => 3
            })
            .ThenByDescending(g => g.ReleaseYear)
            .ThenBy(g => g.Title, StringComparer.OrdinalIgnoreCase)
            .Take(maxCount)
            .Select(g => new PlayerArchetypeExampleGame(
                GameId: g.GameId,
                Title: g.Title!,
                CoverUrl: g.CoverUrl,
                Status: g.CurrentStatus switch
                {
                    GameStatus.Playing => "jogando-agora",
                    GameStatus.Completed => "finalizados",
                    GameStatus.Paused => "pausados",
                    GameStatus.Dropped => "abandonados",
                    _ => "quero-jogar"
                }))
            .ToList();
    }

    private static double RoundScore(double score) =>
        Math.Round(Math.Max(0.0, score), 2, MidpointRounding.AwayFromZero);

    private static int FormatPct(double ratio) =>
        (int)Math.Round(ratio * 100.0, MidpointRounding.AwayFromZero);
}
