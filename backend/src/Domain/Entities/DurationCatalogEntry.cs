using Domain.Exceptions;
using Domain.Services;

namespace Domain.Entities;

public sealed class DurationCatalogEntry
{
    private DurationCatalogEntry() { }

    public int Id { get; private set; }
    public string OriginalTitle { get; private set; } = string.Empty;
    public string NormalizedTitle { get; private set; } = string.Empty;
    public string? Developer { get; private set; }
    public int? ReleaseYear { get; private set; }
    public int? MainStoryMinutes { get; private set; }
    public int? ExplorerMinutes { get; private set; }
    public int? CompletionistMinutes { get; private set; }

    public static DurationCatalogEntry Create(
        string originalTitle,
        string? normalizedTitle,
        string? developer,
        int? releaseYear,
        int? mainStoryMinutes,
        int? explorerMinutes,
        int? completionistMinutes)
    {
        var cleanOriginal = Truncate(originalTitle?.Trim(), 256);
        if (string.IsNullOrWhiteSpace(cleanOriginal))
        {
            throw new DomainException("Título original da entrada de duração é obrigatório.");
        }

        var cleanNormalized = string.IsNullOrWhiteSpace(normalizedTitle)
            ? GameTitleNormalizer.Normalize(cleanOriginal)
            : normalizedTitle.Trim();
        cleanNormalized = Truncate(cleanNormalized, 256) ?? string.Empty;

        var cleanDeveloper = Truncate(developer?.Trim(), 256);

        return new DurationCatalogEntry
        {
            OriginalTitle = cleanOriginal,
            NormalizedTitle = cleanNormalized,
            Developer = string.IsNullOrWhiteSpace(cleanDeveloper) ? null : cleanDeveloper,
            ReleaseYear = releaseYear is > 0 ? releaseYear : null,
            MainStoryMinutes = NormalizeMinutes(mainStoryMinutes),
            ExplorerMinutes = NormalizeMinutes(explorerMinutes),
            CompletionistMinutes = NormalizeMinutes(completionistMinutes)
        };
    }

    private static int? NormalizeMinutes(int? minutes) =>
        minutes is >= 0 ? minutes : null;

    private static string? Truncate(string? value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        return value.Length <= maxLength ? value : value[..maxLength];
    }
}
