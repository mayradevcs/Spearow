using static Domain.Services.ArchetypeCatalog;
using static Domain.Services.ArchetypeMatchers;

namespace Domain.Services;

internal static partial class ArchetypeRules
{
    private static void EvaluateFranchiseFan(
        IReadOnlyList<ArchetypeGameInput> playedGames,
        List<PlayerArchetypeTag> qualified)
    {
        var playedTotal = playedGames.Count;
        var withFranchise = playedGames
            .Select(game => new
            {
                Game = game,
                Franchise = game.Franchise?.Trim()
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
                x.Games.Count,
                Share = (double)x.Games.Count / playedTotal
            })
            .OrderByDescending(x => x.Count)
            .ThenBy(x => x.Platform, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var top = platformCounts[0];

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
                x.Games.Count,
                Share = (double)x.Games.Count / playedTotal
            })
            .OrderByDescending(x => x.Count)
            .ThenBy(x => x.Display, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var maxGenre = orderedGenres[0];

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

        var topGenre = orderedGenres
            .FirstOrDefault(g => !string.Equals(g.Display, "Indie", StringComparison.OrdinalIgnoreCase) && g.Count >= 3 && g.Share >= 0.45);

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
}
