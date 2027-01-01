using static Domain.Services.ArchetypeCatalog;
using static Domain.Services.ArchetypeMatchers;

namespace Domain.Services;

internal static partial class ArchetypeRules
{
    public static void EvaluateInitialArchetypes(
        IReadOnlyList<ArchetypeGameInput> gameList,
        ArchetypeProfileInput profile,
        List<PlayerArchetypeTag> qualified)
    {
        var favorites = profile.FavoriteGames;
        var franchise = profile.FavoriteFranchise?.Trim();
        if (!string.IsNullOrEmpty(franchise))
        {
            qualified.Add(CreateInitialTag(
                code: "franchise_fan",
                label: "Fã de Franquia",
                score: 60,
                reason: $"{franchise} é a franquia favorita do perfil.",
                exampleGames: BuildExampleGames(favorites.Concat(gameList).Where(g =>
                    string.Equals(g.Franchise?.Trim(), franchise, StringComparison.OrdinalIgnoreCase)))));
        }

        AddFromFavorites("sadico", "Sádico", 50, "Soulslike", IsSoulslike);
        AddFromFavorites("horror_fan", "What is your favorite horror movie?", 40, "Terror", IsHorrorGame);
        AddFromFavorites("garimpeiro", "Garimpeiro", 30, "Indie", IsIndieGame);

        var genres = favorites
            .Concat(gameList)
            .DistinctBy(g => g.GameId)
            .SelectMany(g => NormalizeTokens(g.Genres), (Game, Genre) => (Game, Genre))
            .Where(x => !string.Equals(x.Genre, "Indie", StringComparison.OrdinalIgnoreCase))
            .GroupBy(x => x.Genre, x => x.Game, StringComparer.OrdinalIgnoreCase)
            .OrderByDescending(g => g.Count())
            .Take(2)
            .ToList();
        if (genres.Count > 0 && genres[0].Count() >= 2 && (genres.Count == 1 || genres[0].Count() > genres[1].Count()))
        {
            var topGenre = genres[0];
            qualified.Add(CreateInitialTag(
                code: "genre_fan",
                label: $"Fã de {topGenre.Key}",
                score: 20,
                reason: $"{topGenre.Key} é o gênero que mais aparece entre os jogos escolhidos.",
                exampleGames: BuildExampleGames(topGenre)));
        }

        var platforms = profile.Platforms.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        if (platforms.Count == 0)
        {
            return;
        }

        if (platforms.Count(IsRetroPlatform) * 2 > platforms.Count)
        {
            AddFromPlatforms("retro", "Retrô", "A maioria das plataformas do perfil é clássica ou emulador.");
        }
        else if (platforms.Count >= 4)
        {
            AddFromPlatforms("sem_fanboy", "Sem Fanboy", $"O perfil joga em {platforms.Count} plataformas diferentes.");
        }

        void AddFromFavorites(
            string code,
            string label,
            double score,
            string kind,
            Func<ArchetypeGameInput, bool> matches)
        {
            var games = favorites.Where(matches).ToList();
            if (games.Count > 0)
            {
                qualified.Add(CreateInitialTag(
                    code, label, score, $"{games[0].Title} ({kind}) está entre os favoritos do perfil.", BuildExampleGames(games)));
            }
        }

        void AddFromPlatforms(string code, string label, string reason) =>
            qualified.Add(CreateInitialTag(code, label, 10, reason));
    }
}
