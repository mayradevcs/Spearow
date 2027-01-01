using Domain.Enums;
using static Domain.Services.ArchetypeCatalog;
using static Domain.Services.ArchetypeMatchers;

namespace Domain.Services;

internal static partial class ArchetypeRules
{
    public const int DevoradorShortAvgThreshold = 50;
    public const int DevoradorLongAvgThreshold = 35;
    private const double TenHoursInMinutes = 600.0;
    private const int TouristMinGames = 3;
    private const int TouristIdleDays = 45;
    private const int BoredMinPausedGames = 5;
    private const double BoredMinPausedRatio = 0.25;

    public static void EvaluateShelfStateArchetypes(
        IReadOnlyList<ArchetypeGameInput> gameList,
        DateTimeOffset effectiveNow,
        List<PlayerArchetypeTag> qualified)
    {
        var touristGames = gameList.Where(g =>
            g.CurrentStatus == GameStatus.Playing &&
            g.SessionCount > 0 &&
            g.LastSessionAtUtc.HasValue &&
            (effectiveNow - g.LastSessionAtUtc.Value) > TimeSpan.FromDays(TouristIdleDays)).ToList();
        var touristCount = touristGames.Count;

        if (touristCount >= TouristMinGames)
        {
            var score = RoundScore((touristCount - TouristMinGames) * 10.0);
            qualified.Add(CreateTag(
                code: "turista",
                label: "Turista",
                score: score,
                reason: $"{touristCount} jogos em Jogando Agora com sessões registradas estão sem atividade há mais de {TouristIdleDays} dias.",
                exampleGames: BuildExampleGames(touristGames)));
        }

        var pausedGames = gameList.Where(g => g.CurrentStatus == GameStatus.Paused).ToList();
        if (pausedGames.Count >= BoredMinPausedGames)
        {
            var playedCount = gameList.Count(g => g.CurrentStatus != GameStatus.WantToPlay);
            var ratio = (double)pausedGames.Count / playedCount;
            if (ratio >= BoredMinPausedRatio)
            {
                qualified.Add(CreateTag(
                    code: "enjoado",
                    label: "Enjoado",
                    score: RoundScore((ratio - BoredMinPausedRatio) * 100.0),
                    reason: $"{pausedGames.Count} de {playedCount} jogos jogados ({FormatPct(ratio)}%) estão Pausados.",
                    exampleGames: BuildExampleGames(pausedGames)));
            }
        }
    }

    public static void EvaluateCompletedRunArchetypes(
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

        if (playedTotal > 0)
        {
            var sadicoGames = playedGames.Where(IsSoulslike).ToList();
            var sadicoCount = sadicoGames.Count;
            var sadicoRatio = (double)sadicoCount / playedTotal;
            if (sadicoCount >= 5 || (sadicoCount >= 3 && sadicoRatio >= 0.20))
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

            var horrorGames = playedGames.Where(IsHorrorGame).ToList();
            var horrorCount = horrorGames.Count;
            var horrorRatio = (double)horrorCount / playedTotal;
            if (horrorCount >= 5 || (horrorCount >= 3 && horrorRatio >= 0.25))
            {
                var score = RoundScore(Math.Max(
                    (horrorRatio - 0.25) * 100.0,
                    (horrorCount - 5) * 5.0));

                qualified.Add(CreateTag(
                    code: "horror_fan",
                    label: "What is your favorite horror movie?",
                    score: score,
                    reason: $"{horrorCount} de {playedTotal} jogos jogados ({FormatPct(horrorRatio)}%) são de Terror.",
                    exampleGames: BuildExampleGames(horrorGames)));
            }
        }

        var platinumPairs = completedRuns.Where(x => x.Run.CompletionTier == CompletionTier.Platinum).ToList();
        var platinumRuns = platinumPairs.Count;
        var platinumRatio = (double)platinumRuns / total;
        if (platinumRuns >= 3 && platinumRatio >= 0.35)
        {
            qualified.Add(CreateTag(
                code: "hunter_100",
                label: "Caçador de 100%",
                score: RoundScore((platinumRatio - 0.35) * 100.0),
                reason: $"{platinumRuns} de {total} zerados ({FormatPct(platinumRatio)}%) foram concluídos em 100% (Platina).",
                exampleGames: BuildExampleGames(platinumPairs.Select(x => x.Game))));
        }

        if (playedTotal > 0)
        {
            var indieGames = playedGames.Where(IsIndieGame).ToList();
            var indieCount = indieGames.Count;
            var indieRatio = (double)indieCount / playedTotal;
            if (indieCount >= 3 && indieRatio >= 0.40)
            {
                qualified.Add(CreateTag(
                    code: "garimpeiro",
                    label: "Garimpeiro",
                    score: RoundScore((indieRatio - 0.40) * 100.0),
                    reason: $"{indieCount} de {playedTotal} jogos jogados ({FormatPct(indieRatio)}%) são jogos Indie.",
                    exampleGames: BuildExampleGames(indieGames)));
            }
        }

        EvaluateDevorador(completedRuns, qualified);

        if (playedTotal > 0)
        {
            EvaluateFranchiseFan(playedGames, qualified);
        }

        var replayPairs = completedRuns.Where(x => x.Run.IsReplay).ToList();
        var replayRuns = replayPairs.Count;
        var replayRatio = (double)replayRuns / total;
        if (replayRuns >= 2 && replayRatio >= 0.20)
        {
            qualified.Add(CreateTag(
                code: "nostalgico",
                label: "Nostálgico",
                score: RoundScore((replayRatio - 0.20) * 100.0),
                reason: $"{replayRuns} de {total} zerados ({FormatPct(replayRatio)}%) são replays de campanhas.",
                exampleGames: BuildExampleGames(replayPairs.Select(x => x.Game))));
        }

        if (playedTotal > 0)
        {
            var retroGames = playedGames.Where(g => GetGamePlatforms(g).Any(IsRetroPlatform)).ToList();
            var retroCount = retroGames.Count;
            var retroRatio = (double)retroCount / playedTotal;
            if (retroCount >= 3 && retroRatio >= 0.50)
            {
                qualified.Add(CreateTag(
                    code: "retro",
                    label: "Retrô",
                    score: RoundScore((retroRatio - 0.50) * 100.0),
                    reason: $"{retroCount} de {playedTotal} jogos jogados ({FormatPct(retroRatio)}%) foram em plataformas clássicas ou emuladores.",
                    exampleGames: BuildExampleGames(retroGames)));
            }

            EvaluatePlatformDistribution(playedGames, qualified);

            EvaluateGenreDistribution(playedGames, qualified);
        }

        EvaluateReleaseGapArchetypes(completedRuns, total, qualified);

        EvaluateDeLua(completedRuns, effectiveNow.Year, qualified);

        EvaluateZerador(gameList, completedRuns, effectiveNow, qualified);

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
}
