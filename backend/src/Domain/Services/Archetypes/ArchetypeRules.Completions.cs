using Domain.Enums;
using static Domain.Services.ArchetypeCatalog;
using static Domain.Services.ArchetypeMatchers;

namespace Domain.Services;

internal static partial class ArchetypeRules
{
    private static void EvaluateDevorador(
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
            var required = avgMinutes.HasValue && avgMinutes.Value < TenHoursInMinutes
                ? DevoradorShortAvgThreshold
                : DevoradorLongAvgThreshold;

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
                ? $" (média de {(best.Value.AvgMinutes.Value / 60.0):0.0}h, corte de {best.Value.Required})"
                : string.Empty;

            var yearGames = completedRuns
                .Where(x => x.Run.CompletedYear == best.Value.Year)
                .Select(x => x.Game);

            qualified.Add(CreateTag(
                code: "devorador",
                label: "Devorador de Jogos",
                score: RoundScore((best.Value.Count - best.Value.Required) * 5.0),
                reason: $"{best.Value.Count} jogos zerados em {best.Value.Year}{avgLabel}.",
                exampleGames: BuildExampleGames(yearGames)));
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

        var antenadoRatio = (double)antenadoGames.Count / total;
        if (antenadoGames.Count >= 3 && antenadoRatio >= 0.40)
        {
            qualified.Add(CreateTag(
                code: "antenado",
                label: "Antenado",
                score: RoundScore((antenadoRatio - 0.40) * 100.0),
                reason: $"{antenadoGames.Count} de {total} zerados ({FormatPct(antenadoRatio)}%) foram concluídos no lançamento ou até 1 ano depois.",
                exampleGames: BuildExampleGames(antenadoGames)));
        }

        var ninguemVenceRatio = (double)ninguemVenceGames.Count / total;
        if (ninguemVenceGames.Count >= 3 && ninguemVenceRatio >= 0.60)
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
        int currentYear,
        List<PlayerArchetypeTag> qualified)
    {
        var yearCounts = completedRuns
            .Where(x => x.Run.CompletedYear < currentYear)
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

        var pausedRatio = (double)gameList.Count(g => g.CurrentStatus == GameStatus.Paused) / totalUniqueGames;
        if (pausedRatio > 0.15)
        {
            return;
        }

        var cutoffUtc = effectiveNow.AddMonths(-12);
        var recentCompletedRuns = completedRuns.Count(x => IsWithinLast12Months(x.Run, cutoffUtc, effectiveNow));
        if (recentCompletedRuns < 20)
        {
            return;
        }

        var score = RoundScore(
            ((completedUniqueRatio - 0.85) * 100.0) +
            Math.Min(15.0, (recentCompletedRuns - 20) * 2.0));

        qualified.Add(CreateTag(
            code: "zerador",
            label: "Zerador",
            score: score,
            reason: $"{completedUniqueGames} de {totalUniqueGames} jogos da estante ({FormatPct(completedUniqueRatio)}%) zerados, {recentCompletedRuns} zerados nos últimos 12 meses e apenas {FormatPct(pausedRatio)}% pausados.",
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
}
