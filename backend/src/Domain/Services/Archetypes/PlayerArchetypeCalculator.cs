using Domain.Enums;

namespace Domain.Services;

public static class PlayerArchetypeCalculator
{
    public const int MinimumCompletedRuns = 3;

    public static PlayerArchetypeSummary Calculate(
        IEnumerable<ArchetypeGameInput>? games,
        DateTimeOffset nowUtc,
        ArchetypeProfileInput? profile = null)
    {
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

        ArchetypeRules.EvaluateShelfStateArchetypes(gameList, nowUtc, qualified);

        if (!isCalibrating)
        {
            ArchetypeRules.EvaluateCompletedRunArchetypes(gameList, completedRuns, nowUtc, qualified);
        }

        if (profile is not null && (isCalibrating || qualified.Count == 0))
        {
            ArchetypeRules.EvaluateInitialArchetypes(gameList, profile, qualified);
        }

        var ordered = qualified
            .OrderBy(t => ArchetypeCatalog.GetRarityRank(t.Rarity))
            // Profissional é o mais difícil: vence os outros Épicos qualquer que seja a pontuação.
            .ThenByDescending(t => t.Code == "profissional")
            .ThenByDescending(t => t.Score)
            .ThenBy(t => t.Code, StringComparer.Ordinal)
            .ToList();

        return new PlayerArchetypeSummary(
            Primary: ordered.FirstOrDefault(),
            Secondary: ordered.Skip(1).Take(2).ToList(),
            IsCalibrating: isCalibrating,
            CompletedRunsCount: totalCompletedRuns,
            MinimumCompletedRunsRequired: MinimumCompletedRuns);
    }
}