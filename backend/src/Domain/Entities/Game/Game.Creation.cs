using Domain.Exceptions;
using Domain.Services;

namespace Domain.Entities;

public sealed partial class Game
{
    public static Game Create(
        long igdbId,
        string title,
        string coverUrl,
        int releaseYear,
        IEnumerable<string> genres,
        IEnumerable<string> officialPlatforms,
        bool hasSinglePlayerCampaign,
        int igdbGameType = 0,
        long? versionParentId = null,
        int? timeToBeatHastilyMinutes = null,
        int? timeToBeatNormallyMinutes = null,
        int? timeToBeatCompletelyMinutes = null,
        string? summary = null,
        string? developer = null,
        IEnumerable<string>? themes = null,
        IEnumerable<string>? gameModes = null,
        string? franchiseSlug = null,
        string? franchiseName = null,
        DateTimeOffset? firstReleaseDate = null)
    {
        if (!hasSinglePlayerCampaign)
        {
            throw new DomainException("Apenas jogos com campanha single-player são permitidos.");
        }

        if (versionParentId is > 0)
        {
            throw new DomainException(GameEditionFilter.SpecialEditionRejectionMessage);
        }

        if (!GameEditionFilter.IsAllowedIgdbGameType(igdbGameType, igdbId))
        {
            throw new DomainException(GameEditionFilter.DisallowedGameTypeRejectionMessage);
        }

        var cleanTitle = title?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(cleanTitle))
        {
            throw new DomainException("Título do jogo é obrigatório.");
        }

        if (GameEditionFilter.IsCommercialEditionTitle(cleanTitle))
        {
            throw new DomainException(GameEditionFilter.SpecialEditionRejectionMessage);
        }

        var cleanGenres = NormalizeList(genres);
        if (cleanGenres.Count == 0)
        {
            throw new DomainException("Pelo menos um gênero é obrigatório.");
        }

        var cleanPlatforms = NormalizePlatforms(officialPlatforms);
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
            ReleaseYear = releaseYear > 0 ? releaseYear : (firstReleaseDate?.Year ?? 0),
            FirstReleaseDate = firstReleaseDate,
            Genres = cleanGenres,
            OfficialPlatforms = cleanPlatforms,
            HasSinglePlayerCampaign = true,
            TimeToBeatHastilyMinutes = NormalizeDuration(timeToBeatHastilyMinutes),
            TimeToBeatNormallyMinutes = NormalizeDuration(timeToBeatNormallyMinutes),
            TimeToBeatCompletelyMinutes = NormalizeDuration(timeToBeatCompletelyMinutes),
            Summary = NormalizeOptionalText(summary, 1000),
            Developer = NormalizeOptionalText(developer, 160),
            FranchiseSlug = NormalizeOptionalSlug(franchiseSlug, 160),
            FranchiseName = NormalizeOptionalText(franchiseName, 160),
            Themes = themes is null ? [] : NormalizeList(themes),
            GameModes = gameModes is null ? [] : NormalizeList(gameModes)
        };
    }

    public static Game Create(
        int igdbId,
        string title,
        string slug,
        string? coverUrl,
        int? releaseYear,
        IEnumerable<string>? genres = null,
        IEnumerable<string>? officialPlatforms = null,
        int? timeToBeatHastilyMinutes = null,
        int? timeToBeatNormallyMinutes = null,
        int? timeToBeatCompletelyMinutes = null,
        string? summary = null,
        string? developer = null,
        IEnumerable<string>? themes = null,
        IEnumerable<string>? gameModes = null,
        int? versionParentId = null,
        int? igdbGameType = null,
        string? franchiseSlug = null,
        string? franchiseName = null,
        DateTimeOffset? firstReleaseDate = null,
        string? bannerUrl = null)
    {
        if (versionParentId is > 0)
        {
            throw new DomainException(GameEditionFilter.SpecialEditionRejectionMessage);
        }

        if (igdbGameType.HasValue && !GameEditionFilter.IsAllowedIgdbGameType(igdbGameType.Value, igdbId))
        {
            throw new DomainException(GameEditionFilter.DisallowedGameTypeRejectionMessage);
        }

        var cleanTitle = title?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(cleanTitle))
        {
            throw new DomainException("Título do jogo é obrigatório.");
        }

        if (GameEditionFilter.IsCommercialEditionTitle(cleanTitle))
        {
            throw new DomainException(GameEditionFilter.SpecialEditionRejectionMessage);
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
            BannerUrl = NormalizeOptionalText(bannerUrl, 500),
            ReleaseYear = releaseYear ?? firstReleaseDate?.Year ?? 0,
            FirstReleaseDate = firstReleaseDate,
            Genres = genres is null ? [] : NormalizeList(genres),
            OfficialPlatforms = officialPlatforms is null ? [] : NormalizePlatforms(officialPlatforms),
            HasSinglePlayerCampaign = true,
            TimeToBeatHastilyMinutes = NormalizeDuration(timeToBeatHastilyMinutes),
            TimeToBeatNormallyMinutes = NormalizeDuration(timeToBeatNormallyMinutes),
            TimeToBeatCompletelyMinutes = NormalizeDuration(timeToBeatCompletelyMinutes),
            Summary = NormalizeOptionalText(summary, 1000),
            Developer = NormalizeOptionalText(developer, 160),
            FranchiseSlug = NormalizeOptionalSlug(franchiseSlug, 160),
            FranchiseName = NormalizeOptionalText(franchiseName, 160),
            Themes = themes is null ? [] : NormalizeList(themes),
            GameModes = gameModes is null ? [] : NormalizeList(gameModes)
        };
    }
}
