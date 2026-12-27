using Application.Contracts;
using Domain.Entities;
using Domain.Services;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Games;

public static partial class SearchGames
{
    private const int MaxLocalResults = 30;
    private const string LikeEscapeChar = "\\";

    private static async Task<IReadOnlyList<CatalogGameDto>> LoadLocalResultsAsync(
        AppDbContext db,
        string localSearchTerm,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var escaped = EscapeLikePattern(localSearchTerm);
        var pattern = $"%{escaped}%";

        var localRows = await db.Games
            .AsNoTracking()
            .Where(g => EF.Functions.Like(g.Title, pattern, LikeEscapeChar) ||
                        (g.Developer != null && EF.Functions.Like(g.Developer, pattern, LikeEscapeChar)))
            .OrderBy(g => g.Title)
            .ThenBy(g => g.Id)
            .Select(g => new
            {
                IgdbId = g.IgdbId.ToIgdbInt(),
                g.Title,
                g.Slug,
                g.CoverUrl,
                g.ReleaseYear,
                g.FirstReleaseDate,
                g.Genres,
                g.OfficialPlatforms,
                g.Summary,
                g.Developer,
                g.Themes,
                g.MainStoryMinutes,
                g.ExplorerMinutes,
                g.CompletionistMinutes,
                g.DurationSource,
                g.FranchiseSlug,
                g.FranchiseName,
                g.BannerUrl
            })
            .Take(MaxLocalResults)
            .ToListAsync(ct);

        return localRows
            .Where(g => !GameEditionFilter.IsCommercialEditionTitle(g.Title))
            .Select(g => new CatalogGameDto(
                g.IgdbId,
                g.Title,
                g.Slug,
                string.IsNullOrWhiteSpace(g.CoverUrl) ? null : g.CoverUrl,
                g.ReleaseYear == 0 ? null : g.ReleaseYear,
                g.Genres,
                PlatformNormalizer.NormalizeLabels(g.OfficialPlatforms),
                null,
                null,
                null,
                g.Summary,
                g.Developer,
                g.Themes,
                [],
                g.MainStoryMinutes,
                g.ExplorerMinutes,
                g.CompletionistMinutes,
                g.DurationSource,
                FranchiseSlug: g.FranchiseSlug,
                FranchiseName: g.FranchiseName,
                FirstReleaseDate: g.FirstReleaseDate,
                IsUnreleased: Game.IsReleaseDateInFuture(g.FirstReleaseDate, now),
                CollectionName: g.FranchiseName,
                BannerUrl: g.BannerUrl))
            .ToList();
    }

    private static string EscapeLikePattern(string value) =>
        value
            .Replace("\\", "\\\\", StringComparison.Ordinal)
            .Replace("%", "\\%", StringComparison.Ordinal)
            .Replace("_", "\\_", StringComparison.Ordinal);
}