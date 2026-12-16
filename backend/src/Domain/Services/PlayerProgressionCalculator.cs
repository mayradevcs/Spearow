using Domain.Enums;

namespace Domain.Services;

public sealed record CompletedRunInput(
    string Platform,
    GameStatus Status,
    CompletionTier CompletionTier,
    int? CompletedYear,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset? CompletedAtUtc = null);

public sealed record GameProgressionInput(
    Guid GameId,
    IReadOnlyList<string>? Genres,
    int? MainStoryMinutes,
    int? ExplorerMinutes,
    int? CompletionistMinutes,
    IReadOnlyList<CompletedRunInput>? Runs);

public sealed record NextRankRequirements(
    int RequiredRuns,
    int RequiredGenres,
    int RequiredPlatforms,
    int RequiredPlatinums);

public sealed record PlayerProgressionSummary(
    int RankTier,
    int MaxRankTier,
    string RankTitle,
    string? NextRankTitle,
    int TotalXp,
    int TotalCompletedRuns,
    int TotalUniqueCompletedGames,
    int TotalReplays,
    int DistinctGenres,
    int DistinctPlatforms,
    int TotalPlatinums,
    NextRankRequirements? NextRank);

public static class PlayerProgressionCalculator
{
    private sealed record RankDefinition(
        int Tier,
        string Title,
        int RequiredRuns,
        int RequiredGenres,
        int RequiredPlatforms,
        int RequiredPlatinums);

    private static readonly IReadOnlyList<RankDefinition> RanksDescending =
    [
        new(11, "Fearow",            300, 12, 6, 30),
        new(10, "Sem Família",       230, 10, 5, 22),
        new( 9, "Viciado",           180,  9, 4, 15),
        new( 8, "Chad Gamer",        140,  8, 4, 10),
        new( 7, "Anti-Backlog",      105,  7, 3,  6),
        new( 6, "Platinador",         75,  6, 3,  3),
        new( 5, "Parte do Sofá",      50,  5, 2,  1),
        new( 4, "Cria de Lan House",  30,  4, 2,  0),
        new( 3, "Tryhard",            15,  3, 1,  0),
        new( 2, "Casual",              5,  2, 1,  0),
        new( 1, "Noob",                0,  0, 0,  0),
    ];

    public static int? RoundMinutesToHours(int? minutes) =>
        minutes is > 0
            ? Math.Max(1, (minutes.Value / 60) + (minutes.Value % 60 > 30 ? 1 : 0))
            : null;

    public static PlayerProgressionSummary Calculate(IEnumerable<GameProgressionInput>? games)
    {
        var totalXp = 0;
        var totalCompletedRuns = 0;
        var totalUniqueCompletedGames = 0;
        var totalReplays = 0;
        var totalPlatinums = 0;
        var distinctGenres = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var distinctPlatforms = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        if (games is not null)
        {
            foreach (var game in games)
            {
                if (game is null || game.Runs is null || game.Runs.Count == 0)
                {
                    continue;
                }

                var orderedRuns = game.Runs
                    .Where(r => r is not null && r.Status == GameStatus.Completed)
                    .OrderBy(r => r.CompletedYear ?? r.CompletedAtUtc?.Year ?? int.MaxValue)
                    .ThenBy(r => r.CreatedAtUtc)
                    .ToList();

                if (orderedRuns.Count == 0)
                {
                    continue;
                }

                totalUniqueCompletedGames++;
                totalCompletedRuns += orderedRuns.Count;
                totalReplays += orderedRuns.Count - 1;

                AddNormalizedGenres(game.Genres, distinctGenres);

                for (var i = 0; i < orderedRuns.Count; i++)
                {
                    var run = orderedRuns[i];

                    var platform = run.Platform?.Trim();
                    if (!string.IsNullOrWhiteSpace(platform))
                    {
                        distinctPlatforms.Add(platform);
                    }

                    if (run.CompletionTier == CompletionTier.Platinum)
                    {
                        totalPlatinums++;
                    }

                    var replayMultiplier = i == 0 ? 1.0m : 0.5m;
                    var (durationMinutes, tierMultiplier) = ResolveTierDurationAndMultiplier(game, run.CompletionTier);
                    var estimatedHours = RoundMinutesToHours(durationMinutes);
                    var baseXp = estimatedHours.HasValue ? 80 + (estimatedHours.Value * 6) : 100;
                    var runXp = (int)Math.Round(baseXp * tierMultiplier * replayMultiplier, MidpointRounding.AwayFromZero);

                    totalXp += runXp;
                }
            }
        }

        var rankIndex = 0;
        for (var i = 0; i < RanksDescending.Count; i++)
        {
            var r = RanksDescending[i];
            if (totalCompletedRuns >= r.RequiredRuns &&
                distinctGenres.Count >= r.RequiredGenres &&
                distinctPlatforms.Count >= r.RequiredPlatforms &&
                totalPlatinums >= r.RequiredPlatinums)
            {
                rankIndex = i;
                break;
            }
        }

        var currentRank = RanksDescending[rankIndex];
        var nextRankDef = rankIndex > 0 ? RanksDescending[rankIndex - 1] : null;
        var nextRank = nextRankDef is null
            ? null
            : new NextRankRequirements(
                nextRankDef.RequiredRuns,
                nextRankDef.RequiredGenres,
                nextRankDef.RequiredPlatforms,
                nextRankDef.RequiredPlatinums);

        return new PlayerProgressionSummary(
            RankTier: currentRank.Tier,
            MaxRankTier: RanksDescending[0].Tier,
            RankTitle: currentRank.Title,
            NextRankTitle: nextRankDef?.Title,
            TotalXp: totalXp,
            TotalCompletedRuns: totalCompletedRuns,
            TotalUniqueCompletedGames: totalUniqueCompletedGames,
            TotalReplays: totalReplays,
            DistinctGenres: distinctGenres.Count,
            DistinctPlatforms: distinctPlatforms.Count,
            TotalPlatinums: totalPlatinums,
            NextRank: nextRank);
    }

    private static void AddNormalizedGenres(IReadOnlyList<string>? genres, HashSet<string> target)
    {
        if (genres is null || genres.Count == 0)
        {
            return;
        }

        foreach (var raw in genres)
        {
            if (string.IsNullOrWhiteSpace(raw))
            {
                continue;
            }

            var tokens = raw.Split(',', StringSplitOptions.RemoveEmptyEntries);
            foreach (var token in tokens)
            {
                var trimmed = token.Trim();
                if (!string.IsNullOrWhiteSpace(trimmed))
                {
                    target.Add(trimmed);
                }
            }
        }
    }

    private static (int? DurationMinutes, decimal TierMultiplier) ResolveTierDurationAndMultiplier(
        GameProgressionInput game,
        CompletionTier tier)
    {
        var main = PositiveOrNull(game.MainStoryMinutes);
        var explorer = PositiveOrNull(game.ExplorerMinutes);
        var completionist = PositiveOrNull(game.CompletionistMinutes);

        return tier switch
        {
            CompletionTier.Platinum => (completionist ?? explorer ?? main, 1.6m),
            CompletionTier.Explorer => (explorer ?? main, 1.3m),
            _ => (main, 1.0m)
        };
    }

    private static int? PositiveOrNull(int? minutes) =>
        minutes is > 0 ? minutes : null;
}
