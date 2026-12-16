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
    public List<string> Themes { get; private set; } = [];
    public List<string> GameModes { get; private set; } = [];
    public bool HasSinglePlayerCampaign { get; private set; }
    public int? TimeToBeatHastilyMinutes { get; private set; }
    public int? TimeToBeatNormallyMinutes { get; private set; }
    public int? TimeToBeatCompletelyMinutes { get; private set; }
    public string? Summary { get; private set; }
    public string? Developer { get; private set; }
    public int? MainStoryMinutes { get; private set; }
    public int? ExplorerMinutes { get; private set; }
    public int? CompletionistMinutes { get; private set; }
    public string? DurationSource { get; private set; }
    public DateTimeOffset? DurationSyncedAtUtc { get; private set; }

    public static Game Create(
        long igdbId,
        string title,
        string coverUrl,
        int releaseYear,
        IEnumerable<string> genres,
        IEnumerable<string> officialPlatforms,
        bool hasSinglePlayerCampaign,
        int igdbCategory = 0,
        long? versionParentId = null,
        int? timeToBeatHastilyMinutes = null,
        int? timeToBeatNormallyMinutes = null,
        int? timeToBeatCompletelyMinutes = null,
        string? summary = null,
        string? developer = null,
        IEnumerable<string>? themes = null,
        IEnumerable<string>? gameModes = null)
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
            ReleaseYear = releaseYear,
            Genres = cleanGenres,
            OfficialPlatforms = cleanPlatforms,
            HasSinglePlayerCampaign = true,
            TimeToBeatHastilyMinutes = NormalizeDuration(timeToBeatHastilyMinutes),
            TimeToBeatNormallyMinutes = NormalizeDuration(timeToBeatNormallyMinutes),
            TimeToBeatCompletelyMinutes = NormalizeDuration(timeToBeatCompletelyMinutes),
            Summary = NormalizeOptionalText(summary, 1000),
            Developer = NormalizeOptionalText(developer, 160),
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
        IEnumerable<string>? gameModes = null)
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
            Genres = genres is null ? [] : NormalizeList(genres),
            OfficialPlatforms = officialPlatforms is null ? [] : NormalizePlatforms(officialPlatforms),
            HasSinglePlayerCampaign = true,
            TimeToBeatHastilyMinutes = NormalizeDuration(timeToBeatHastilyMinutes),
            TimeToBeatNormallyMinutes = NormalizeDuration(timeToBeatNormallyMinutes),
            TimeToBeatCompletelyMinutes = NormalizeDuration(timeToBeatCompletelyMinutes),
            Summary = NormalizeOptionalText(summary, 1000),
            Developer = NormalizeOptionalText(developer, 160),
            Themes = themes is null ? [] : NormalizeList(themes),
            GameModes = gameModes is null ? [] : NormalizeList(gameModes)
        };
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
        IEnumerable<string>? gameModes = null)
    {
        if (string.IsNullOrWhiteSpace(CoverUrl) && !string.IsNullOrWhiteSpace(coverUrl))
        {
            CoverUrl = coverUrl.Trim();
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

        if (officialPlatforms is not null)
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

    public bool NeedsDurationSync() =>
        DurationSyncedAtUtc is null ||
        (string.Equals(DurationSource, "igdb", StringComparison.OrdinalIgnoreCase) &&
         MainStoryMinutes is null);

    public void ApplySyncedDurations(
        int? mainStoryMinutes,
        int? explorerMinutes,
        int? completionistMinutes,
        string? source,
        DateTimeOffset syncedAtUtc)
    {
        if (string.Equals(DurationSource, "manual", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        DurationSyncedAtUtc = syncedAtUtc;

        if (!string.IsNullOrWhiteSpace(source))
        {
            MainStoryMinutes = mainStoryMinutes is >= 0 ? mainStoryMinutes : null;
            ExplorerMinutes = explorerMinutes is >= 0 ? explorerMinutes : null;
            CompletionistMinutes = completionistMinutes is >= 0 ? completionistMinutes : null;
            DurationSource = NormalizeOptionalText(source.ToLowerInvariant(), 16);
        }
    }

    public void SetManualDurations(
        int? mainStoryMinutes,
        int? explorerMinutes,
        int? completionistMinutes,
        DateTimeOffset updatedAtUtc)
    {
        if (mainStoryMinutes < 0 || explorerMinutes < 0 || completionistMinutes < 0)
        {
            throw new DomainException("As estimativas de duração devem ser maiores ou iguais a zero.");
        }

        MainStoryMinutes = mainStoryMinutes;
        ExplorerMinutes = explorerMinutes;
        CompletionistMinutes = completionistMinutes;
        DurationSource = "manual";
        DurationSyncedAtUtc = updatedAtUtc;
    }

    public IReadOnlyList<string> GetAvailableShelfPlatforms() =>
        OfficialPlatforms.Count > 0
            ? [.. OfficialPlatforms, GenericEmulatorPlatform]
            : ["PC", GenericEmulatorPlatform];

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
            .Where(v => !string.Equals(v, GenericEmulatorPlatform, StringComparison.OrdinalIgnoreCase))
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
}
