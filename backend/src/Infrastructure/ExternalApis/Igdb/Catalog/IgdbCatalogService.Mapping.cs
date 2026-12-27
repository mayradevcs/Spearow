using Application.Contracts;
using Domain.Entities;
using Domain.Services;

namespace Infrastructure.ExternalApis.Igdb;

public sealed partial class IgdbCatalogService
{
    private const string CooperativeModeName = "Cooperativo";

    private static readonly Dictionary<string, string> GenreDisplayNames = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Role-playing (RPG)"] = "RPG",
        ["Adventure"] = "Aventura",
        ["Hack and slash/Beat 'em up"] = "Ação & Combate",
        ["Shooter"] = "Shooter",
        ["Indie"] = "Indie",
        ["Platform"] = "Plataforma",
        ["Strategy"] = "Estratégia",
        ["Turn-based strategy (TBS)"] = "Estratégia por Turnos",
        ["Real Time Strategy (RTS)"] = "RTS",
        ["Tactical"] = "Tático",
        ["Fighting"] = "Luta",
        ["Racing"] = "Corrida",
        ["Puzzle"] = "Puzzle",
        ["Simulator"] = "Simulador",
        ["Point-and-click"] = "Point & Click",
        ["Visual Novel"] = "Visual Novel",
        ["Arcade"] = "Arcade",
        ["Sport"] = "Esporte",
        ["Music"] = "Musical",
        ["Card & Board Game"] = "Cartas & Tabuleiro"
    };

    // O IGDB não indica o gênero principal e o app exibe o primeiro da lista.
    private static readonly string[] GenrePriority =
    [
        "Ação & Combate", "Luta", "Shooter", "RPG", "Estratégia por Turnos", "RTS", "Tático", "Estratégia",
        "Corrida", "Esporte", "Musical", "Cartas & Tabuleiro", "Visual Novel", "Point & Click", "Simulador",
        "Plataforma", "Puzzle", "Arcade", "Aventura", "Indie"
    ];

    private static readonly Dictionary<string, string> ThemeDisplayNames = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Action"] = "Ação",
        ["Fantasy"] = "Fantasia",
        ["Science fiction"] = "Ficção Científica",
        ["Horror"] = "Terror",
        ["Thriller"] = "Suspense",
        ["Survival"] = "Sobrevivência",
        ["Historical"] = "Histórico",
        ["Mystery"] = "Mistério",
        ["Drama"] = "Drama",
        ["Open world"] = "Mundo Aberto",
        ["Stealth"] = "Furtividade",
        ["Comedy"] = "Comédia"
    };

    private static CatalogGameDto MapGamePayload(
        IgdbGamePayload item,
        DateTimeOffset nowUtc,
        IReadOnlyList<string>? extraPlatforms = null)
    {
        var genres = (item.Genres ?? [])
            .Select(g => NormalizeGenreName(g.Name))
            .Where(n => !string.IsNullOrWhiteSpace(n))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Cast<string>()
            .OrderBy(GetGenrePriority)
            .ToList();

        var basePlatforms = ExtractCanonicalPlatforms(item.Platforms);
        var platforms = PlatformNormalizer.MergeCanonical(basePlatforms, extraPlatforms);

        var developer = item.InvolvedCompanies?
            .FirstOrDefault(ic => ic.Developer == true && !string.IsNullOrWhiteSpace(ic.Company?.Name))
            ?.Company?.Name?.Trim()
            ?? item.InvolvedCompanies?
                .FirstOrDefault(ic => !string.IsNullOrWhiteSpace(ic.Company?.Name))
                ?.Company?.Name?.Trim();

        var summary = string.IsNullOrWhiteSpace(item.Summary)
            ? null
            : item.Summary.Trim();

        var themes = (item.Themes ?? [])
            .Select(t => NormalizeDisplayName(t.Name, ThemeDisplayNames))
            .Where(n => !string.IsNullOrWhiteSpace(n))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Cast<string>()
            .ToList();

        var collection = item.Collections?
            .FirstOrDefault(c => !string.IsNullOrWhiteSpace(c.Name))
            ?? (item.Collection is not null && !string.IsNullOrWhiteSpace(item.Collection.Name)
                ? item.Collection
                : null);

        var franchise = item.Franchises?
            .FirstOrDefault(f => !string.IsNullOrWhiteSpace(f.Name))
            ?? (item.Franchise is not null && !string.IsNullOrWhiteSpace(item.Franchise.Name)
                ? item.Franchise
                : null)
            ?? collection;

        var franchiseSlug = string.IsNullOrWhiteSpace(franchise?.Slug)
            ? null
            : franchise.Slug.Trim().ToLowerInvariant();
        var franchiseName = string.IsNullOrWhiteSpace(franchise?.Name)
            ? null
            : franchise.Name.Trim();

        var collectionName = string.IsNullOrWhiteSpace(collection?.Name)
            ? franchiseName
            : collection.Name.Trim();

        DateTimeOffset? firstReleaseDate = item.FirstReleaseDate.HasValue
            ? DateTimeOffset.FromUnixTimeSeconds(item.FirstReleaseDate.Value)
            : null;
        var isUnreleased = Game.IsReleaseDateInFuture(firstReleaseDate, nowUtc);

        return new CatalogGameDto(
            IgdbId: item.Id,
            Title: item.Name,
            Slug: item.Slug,
            CoverUrl: string.IsNullOrWhiteSpace(item.Cover?.ImageId)
                ? null
                : $"https://images.igdb.com/igdb/image/upload/t_cover_big/{item.Cover.ImageId}.jpg",
            ReleaseYear: firstReleaseDate?.Year,
            Genres: genres,
            Platforms: platforms,
            TimeToBeatHastilyMinutes: null,
            TimeToBeatNormallyMinutes: null,
            TimeToBeatCompletelyMinutes: null,
            Summary: summary,
            Developer: developer,
            Themes: themes,
            GameModes: MapGameModes(item.GameModes),
            MainStoryMinutes: null,
            ExplorerMinutes: null,
            CompletionistMinutes: null,
            DurationSource: null,
            VersionParentId: item.VersionParent,
            GameType: item.GameType,
            // Remaster (9) e expandida (10) são o mesmo jogo para o XP; remake (8) não.
            OriginalIgdbId: item.GameType is 9 or 10 ? item.ParentGame : null,
            FranchiseSlug: franchiseSlug,
            FranchiseName: franchiseName,
            FirstReleaseDate: firstReleaseDate,
            IsUnreleased: isUnreleased,
            CollectionName: collectionName,
            BannerUrl: MapBannerUrl(item),
            IsMultiplayerOnly: IsMultiplayerOnly(item));
    }

    private static bool IsCatalogEligiblePayload(IgdbGamePayload item)
    {
        if (string.IsNullOrWhiteSpace(item.Name) || string.IsNullOrWhiteSpace(item.Slug))
        {
            return false;
        }

        if (item.VersionParent is not null)
        {
            return false;
        }

        if (item.GameType.HasValue && !GameEditionFilter.IsAllowedIgdbGameType(item.GameType.Value, item.Id))
        {
            return false;
        }

        if (GameEditionFilter.IsShelvedIgdbStatus(item.GameStatus))
        {
            return false;
        }

        if (IsMultiplayerOnly(item))
        {
            return false;
        }

        return !GameEditionFilter.IsCommercialEditionTitle(item.Name);
    }

    // Sem a informação na IGDB, o jogo passa.
    private static bool IsMultiplayerOnly(IgdbGamePayload item) =>
        item.GameModes is { Count: > 0 } modes && !GameEditionFilter.HasCampaignMode(modes);

    private static List<string> MapGameModes(IReadOnlyList<int>? modes) =>
        modes?.Contains(GameEditionFilter.IgdbCooperativeMode) == true ? [CooperativeModeName] : [];

    // Banner: arte promocional deitada (sem logo, depois com logo); sem ela, captura de tela.
    private static string? MapBannerUrl(IgdbGamePayload item)
    {
        var artwork = (item.Artworks ?? [])
            .Where(art => art.Width is not { } width || art.Height is not { } height || width * 10 >= height * 13)
            .Select(art => (art.ImageId, Rank: BannerRank(art.ArtworkType)))
            .Where(art => art.Rank is not null)
            .OrderBy(art => art.Rank)
            .Select(art => art.ImageId);

        var imageId = artwork.Concat((item.Screenshots ?? []).Select(image => image.ImageId))
            .FirstOrDefault(id => !string.IsNullOrWhiteSpace(id));

        return imageId is null ? null : $"https://images.igdb.com/igdb/image/upload/t_screenshot_big/{imageId}.jpg";
    }

    // Tipos de arte da IGDB; logos, ícones, capas e infográficos ficam de fora.
    private static int? BannerRank(int? artworkType) => artworkType switch
    {
        2 => 0, // key art sem logo
        3 => 1, // key art com logo
        1 or null => 2, // arte genérica
        _ => null
    };

    private static List<CatalogGameDto> DeduplicateSearchResults(IEnumerable<CatalogGameDto> candidates)
    {
        var results = new List<CatalogGameDto>();
        var indexByIgdbId = new Dictionary<int, int>();
        var indexByTitleKey = new Dictionary<string, int>(StringComparer.Ordinal);

        foreach (var candidate in candidates)
        {
            var titleKey = GameEditionFilter.NormalizeTitleKey(candidate.Title);
            var titleDedupeKey = string.IsNullOrEmpty(titleKey)
                ? string.Empty
                : $"{titleKey}|{candidate.ReleaseYear?.ToString() ?? "unknown"}";

            if (candidate.IgdbId > 0 && indexByIgdbId.TryGetValue(candidate.IgdbId, out var existingById))
            {
                if (IsPreferredCandidate(candidate, results[existingById]))
                {
                    results[existingById] = candidate;
                }
                continue;
            }

            if (!string.IsNullOrEmpty(titleDedupeKey) && indexByTitleKey.TryGetValue(titleDedupeKey, out var existingByTitle))
            {
                if (IsPreferredCandidate(candidate, results[existingByTitle]))
                {
                    results[existingByTitle] = candidate;
                    if (candidate.IgdbId > 0)
                    {
                        indexByIgdbId[candidate.IgdbId] = existingByTitle;
                    }
                }
                continue;
            }

            var idx = results.Count;
            results.Add(candidate);
            if (candidate.IgdbId > 0)
            {
                indexByIgdbId[candidate.IgdbId] = idx;
            }
            if (!string.IsNullOrEmpty(titleDedupeKey))
            {
                indexByTitleKey[titleDedupeKey] = idx;
            }
        }

        return results;
    }

    private static bool IsPreferredCandidate(CatalogGameDto candidate, CatalogGameDto current)
    {
        var candidateTypeRank = GetGameTypePriority(candidate.GameType);
        var currentTypeRank = GetGameTypePriority(current.GameType);
        if (candidateTypeRank != currentTypeRank)
        {
            return candidateTypeRank < currentTypeRank;
        }

        var candidateYear = candidate.ReleaseYear ?? int.MaxValue;
        var currentYear = current.ReleaseYear ?? int.MaxValue;
        return candidateYear < currentYear;
    }

    private static int GetGameTypePriority(int? gameType) => gameType switch
    {
        0 => 0,
        null => 1,
        8 => 2,
        _ => 3
    };

    private static string? NormalizeDisplayName(string? raw, IReadOnlyDictionary<string, string> map)
    {
        var trimmed = raw?.Trim();
        if (string.IsNullOrWhiteSpace(trimmed)) return null;
        return map.TryGetValue(trimmed, out var mapped) ? mapped : trimmed;
    }

    private static int GetGenrePriority(string genre)
    {
        var index = Array.IndexOf(GenrePriority, genre);
        return index < 0 ? GenrePriority.Length : index;
    }

    private static string? NormalizeGenreName(string? raw)
    {
        var trimmed = raw?.Trim();
        if (string.IsNullOrWhiteSpace(trimmed)) return null;
        return GenreDisplayNames.TryGetValue(trimmed, out var mapped) ? mapped : trimmed;
    }
}
