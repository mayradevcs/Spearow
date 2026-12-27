namespace Domain.Entities;

public sealed partial class Game
{
    /// <summary>Id na IGDB do original, quando este é um remaster ou uma edição expandida.</summary>
    public long? OriginalIgdbId { get; private set; }

    public void LinkOriginal(long? igdbId)
    {
        if (igdbId > 0 && igdbId != IgdbId)
        {
            OriginalIgdbId = igdbId;
        }
    }

    public void UpdateMetadata(
        string? coverUrl,
        int? releaseYear,
        IEnumerable<string>? genres,
        IEnumerable<string>? officialPlatforms,
        int? timeToBeatHastilyMinutes,
        int? timeToBeatNormallyMinutes,
        int? timeToBeatCompletelyMinutes,
        string? summary,
        string? developer,
        IEnumerable<string>? themes = null,
        IEnumerable<string>? gameModes = null,
        string? franchiseSlug = null,
        string? franchiseName = null,
        DateTimeOffset? firstReleaseDate = null,
        string? bannerUrl = null)
    {
        if (string.IsNullOrWhiteSpace(CoverUrl) && !string.IsNullOrWhiteSpace(coverUrl))
        {
            CoverUrl = coverUrl.Trim();
        }

        // Diferente da capa, o banner acompanha o catálogo: quando a arte muda, vale a nova.
        var cleanBanner = NormalizeOptionalText(bannerUrl, 500);
        if (cleanBanner is not null) BannerUrl = cleanBanner;

        if (firstReleaseDate.HasValue)
        {
            FirstReleaseDate = firstReleaseDate;
            if (ReleaseYear == 0)
            {
                ReleaseYear = firstReleaseDate.Value.Year;
            }
        }

        if (ReleaseYear == 0 && releaseYear is > 0)
        {
            ReleaseYear = releaseYear.Value;
        }

        if (genres is not null)
        {
            var cleanGenres = NormalizeList(genres);
            if (cleanGenres.Count > 0)
            {
                Genres = cleanGenres;
            }
        }

        if (officialPlatforms is not null && !PlatformsLocked)
        {
            var cleanPlatforms = NormalizePlatforms(officialPlatforms);
            if (cleanPlatforms.Count > 0)
            {
                OfficialPlatforms = cleanPlatforms;
            }
        }

        var cleanHastily = NormalizeDuration(timeToBeatHastilyMinutes);
        if (cleanHastily.HasValue) TimeToBeatHastilyMinutes = cleanHastily;

        var cleanNormally = NormalizeDuration(timeToBeatNormallyMinutes);
        if (cleanNormally.HasValue) TimeToBeatNormallyMinutes = cleanNormally;

        var cleanCompletely = NormalizeDuration(timeToBeatCompletelyMinutes);
        if (cleanCompletely.HasValue) TimeToBeatCompletelyMinutes = cleanCompletely;

        var cleanSummary = NormalizeOptionalText(summary, 1000);
        if (!string.IsNullOrWhiteSpace(cleanSummary)) Summary = cleanSummary;

        var cleanDeveloper = NormalizeOptionalText(developer, 160);
        if (!string.IsNullOrWhiteSpace(cleanDeveloper)) Developer = cleanDeveloper;

        var cleanFranchiseSlug = NormalizeOptionalSlug(franchiseSlug, 160);
        if (string.IsNullOrWhiteSpace(FranchiseSlug) && !string.IsNullOrWhiteSpace(cleanFranchiseSlug))
        {
            FranchiseSlug = cleanFranchiseSlug;
        }

        var cleanFranchiseName = NormalizeOptionalText(franchiseName, 160);
        if (string.IsNullOrWhiteSpace(FranchiseName) && !string.IsNullOrWhiteSpace(cleanFranchiseName))
        {
            FranchiseName = cleanFranchiseName;
        }

        if (themes is not null)
        {
            var cleanThemes = NormalizeList(themes);
            if (cleanThemes.Count > 0)
            {
                Themes = cleanThemes;
            }
        }

        if (gameModes is not null)
        {
            var cleanGameModes = NormalizeList(gameModes);
            if (cleanGameModes.Count > 0)
            {
                GameModes = cleanGameModes;
            }
        }
    }

    private static List<string> NormalizeList(IEnumerable<string> values) =>
        values
            .Where(v => !string.IsNullOrWhiteSpace(v))
            .Select(v => v.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

    private static List<string> NormalizePlatforms(IEnumerable<string> values) =>
        values
            .Where(v => !string.IsNullOrWhiteSpace(v))
            .Select(v => v.Trim())
            .Where(v =>
                !string.Equals(v, GenericEmulatorPlatform, StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(v, GenericPortablePlatform, StringComparison.OrdinalIgnoreCase))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

    private static int? NormalizeDuration(int? minutes) =>
        minutes is > 0 ? minutes : null;

    private static string? NormalizeOptionalText(string? value, int maxLength)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrWhiteSpace(trimmed)) return null;
        return trimmed.Length <= maxLength ? trimmed : trimmed[..maxLength];
    }

    private static string? NormalizeOptionalSlug(string? value, int maxLength)
    {
        var trimmed = value?.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(trimmed)) return null;
        return trimmed.Length <= maxLength ? trimmed : trimmed[..maxLength];
    }
}
