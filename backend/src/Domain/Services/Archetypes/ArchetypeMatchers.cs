using Domain.Enums;

namespace Domain.Services;

internal static class ArchetypeMatchers
{
    public static bool IsSoulslike(ArchetypeGameInput game)
    {
        if (!string.IsNullOrWhiteSpace(game.Slug) &&
            ArchetypeCatalog.SoulslikeSlugs.Contains(game.Slug.Trim()))
        {
            return true;
        }

        return NormalizeTokens(game.Keywords).Any(ArchetypeCatalog.SoulslikeKeywords.Contains) ||
               NormalizeTokens(game.Genres).Any(ArchetypeCatalog.SoulslikeKeywords.Contains) ||
               NormalizeTokens(game.Themes).Any(ArchetypeCatalog.SoulslikeKeywords.Contains);
    }

    public static bool IsHorrorGame(ArchetypeGameInput game) =>
        NormalizeTokens(game.Themes).Any(ArchetypeCatalog.HorrorThemes.Contains) ||
        NormalizeTokens(game.Genres).Any(ArchetypeCatalog.HorrorThemes.Contains);

    public static bool IsIndieGame(ArchetypeGameInput game) =>
        NormalizeTokens(game.Genres).Any(t => string.Equals(t, "Indie", StringComparison.OrdinalIgnoreCase)) ||
        NormalizeTokens(game.Themes).Any(t => string.Equals(t, "Indie", StringComparison.OrdinalIgnoreCase)) ||
        NormalizeTokens(game.Keywords).Any(t => string.Equals(t, "Indie", StringComparison.OrdinalIgnoreCase));

    public static bool IsRetroPlatform(string? platform)
    {
        var trimmed = platform?.Trim();
        if (string.IsNullOrWhiteSpace(trimmed))
        {
            return false;
        }

        if (ArchetypeCatalog.RetroPlatforms.Contains(trimmed))
        {
            return true;
        }

        return trimmed.Contains("emulador", StringComparison.OrdinalIgnoreCase) ||
               trimmed.Contains("retro", StringComparison.OrdinalIgnoreCase) ||
               trimmed.Contains("retrô", StringComparison.OrdinalIgnoreCase);
    }

    public static List<string> NormalizeTokens(IReadOnlyList<string>? values)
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

    public static IReadOnlyList<string> GetGamePlatforms(ArchetypeGameInput game)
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

    public static IReadOnlyList<PlayerArchetypeExampleGame> BuildExampleGames(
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
                Genres: g.Genres,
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

    public static double RoundScore(double score) =>
        Math.Round(Math.Max(0.0, score), 2, MidpointRounding.AwayFromZero);

    public static int FormatPct(double ratio) =>
        (int)Math.Round(ratio * 100.0, MidpointRounding.AwayFromZero);
}