using Domain.Exceptions;

namespace Domain.Entities;

public sealed class Game
{
    public const string GenericEmulatorPlatform = "Emulador";
    private static readonly int[] AllowedIgdbCategories = [0, 8, 9];

    private Game() { }

    public Guid Id { get; private set; }
    public long IgdbId { get; private set; }
    public string Title { get; private set; } = string.Empty;
    public string Slug { get; private set; } = string.Empty;
    public string CoverUrl { get; private set; } = string.Empty;
    public int ReleaseYear { get; private set; }
    public List<string> Genres { get; private set; } = [];
    public List<string> OfficialPlatforms { get; private set; } = [];
    public bool HasSinglePlayerCampaign { get; private set; }

    public static Game Create(
        long igdbId,
        string title,
        string coverUrl,
        int releaseYear,
        IEnumerable<string> genres,
        IEnumerable<string> officialPlatforms,
        bool hasSinglePlayerCampaign,
        int igdbCategory = 0,
        long? versionParentId = null)
    {
        if (!hasSinglePlayerCampaign)
        {
            throw new DomainException("Apenas jogos com campanha single-player são permitidos.");
        }

        if (!AllowedIgdbCategories.Contains(igdbCategory) || versionParentId is not null)
        {
            throw new DomainException("DLCs, expansões, bundles e mods não são permitidos no catálogo.");
        }

        var cleanTitle = title?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(cleanTitle))
        {
            throw new DomainException("Título do jogo é obrigatório.");
        }

        var cleanGenres = genres
            .Select(g => g.Trim())
            .Where(g => !string.IsNullOrWhiteSpace(g))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        if (cleanGenres.Count == 0)
        {
            throw new DomainException("Pelo menos um gênero é obrigatório.");
        }

        var cleanPlatforms = officialPlatforms
            .Select(p => p.Trim())
            .Where(p => !string.IsNullOrWhiteSpace(p) &&
                        !string.Equals(p, GenericEmulatorPlatform, StringComparison.OrdinalIgnoreCase))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        if (cleanPlatforms.Count == 0)
        {
            throw new DomainException("Pelo menos uma plataforma oficial é obrigatória.");
        }

        return new Game
        {
            Id = Guid.CreateVersion7(),
            IgdbId = igdbId,
            Title = cleanTitle,
            Slug = cleanTitle.ToLowerInvariant().Replace(' ', '-'),
            CoverUrl = coverUrl?.Trim() ?? string.Empty,
            ReleaseYear = releaseYear,
            Genres = cleanGenres,
            OfficialPlatforms = cleanPlatforms,
            HasSinglePlayerCampaign = true
        };
    }

    public static Game Create(
        int igdbId,
        string title,
        string slug,
        string? coverUrl,
        int? releaseYear)
    {
        var cleanTitle = title?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(cleanTitle))
        {
            throw new DomainException("Título do jogo é obrigatório.");
        }

        var cleanSlug = slug?.Trim().ToLowerInvariant() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(cleanSlug))
        {
            throw new DomainException("Slug do jogo é obrigatório.");
        }

        return new Game
        {
            Id = Guid.CreateVersion7(),
            IgdbId = igdbId,
            Title = cleanTitle,
            Slug = cleanSlug,
            CoverUrl = coverUrl?.Trim() ?? string.Empty,
            ReleaseYear = releaseYear ?? 0,
            HasSinglePlayerCampaign = true
        };
    }

    public IReadOnlyList<string> GetAvailableShelfPlatforms() =>
        [.. OfficialPlatforms, GenericEmulatorPlatform];
}
