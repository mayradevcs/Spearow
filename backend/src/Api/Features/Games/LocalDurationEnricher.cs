using Application.Contracts;
using Domain.Services;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Durations;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Games;

internal static class LocalDurationEnricher
{
    public static async Task<IReadOnlyList<CatalogGameDto>> EnrichAsync(
        IReadOnlyList<CatalogGameDto> items,
        AppDbContext db,
        CancellationToken ct)
    {
        if (items.Count == 0)
        {
            return items;
        }

        var igdbIds = items
            .Where(i => i.IgdbId > 0)
            .Select(i => (long)i.IgdbId)
            .Distinct()
            .ToList();

        var localGamesByIgdbId = igdbIds.Count == 0
            ? new Dictionary<long, LocalGameDuration>()
            : (await db.Games
                .AsNoTracking()
                .Where(g => igdbIds.Contains(g.IgdbId) && g.DurationSource != null)
                .Select(g => new
                {
                    g.IgdbId,
                    g.MainStoryMinutes,
                    g.ExplorerMinutes,
                    g.CompletionistMinutes,
                    g.DurationSource,
                    g.DurationSyncedAtUtc
                })
                .ToListAsync(ct))
                .Select(g => new LocalGameDuration(
                    g.IgdbId,
                    g.MainStoryMinutes,
                    g.ExplorerMinutes,
                    g.CompletionistMinutes,
                    g.DurationSource!,
                    g.DurationSyncedAtUtc))
                .Where(IsUsableLocalDuration)
                .ToDictionary(g => g.IgdbId);

        var normalizedTitles = items
            .Where(i => i.IgdbId <= 0 || !localGamesByIgdbId.ContainsKey(i.IgdbId))
            .Select(i => GameTitleNormalizer.Normalize(i.Title))
            .Where(t => !string.IsNullOrWhiteSpace(t))
            .Distinct(StringComparer.Ordinal)
            .ToList();

        var seedByNormalizedTitle = normalizedTitles.Count == 0
            ? new Dictionary<string, List<Domain.Entities.DurationCatalogEntry>>(StringComparer.Ordinal)
            : (await db.DurationCatalogEntries
                .AsNoTracking()
                .Where(e => normalizedTitles.Contains(e.NormalizedTitle) &&
                            (e.MainStoryMinutes != null || e.ExplorerMinutes != null || e.CompletionistMinutes != null))
                .ToListAsync(ct))
                .GroupBy(e => e.NormalizedTitle, StringComparer.Ordinal)
                .ToDictionary(g => g.Key, g => g.ToList(), StringComparer.Ordinal);

        var enriched = new List<CatalogGameDto>(items.Count);
        foreach (var item in items)
        {
            if (item.IgdbId > 0 && localGamesByIgdbId.TryGetValue(item.IgdbId, out var local))
            {
                enriched.Add(item with
                {
                    TimeToBeatHastilyMinutes = null,
                    TimeToBeatNormallyMinutes = null,
                    TimeToBeatCompletelyMinutes = null,
                    MainStoryMinutes = local.MainStoryMinutes,
                    ExplorerMinutes = local.ExplorerMinutes,
                    CompletionistMinutes = local.CompletionistMinutes,
                    DurationSource = local.DurationSource
                });
                continue;
            }

            var normalizedTitle = GameTitleNormalizer.Normalize(item.Title);
            if (!string.IsNullOrWhiteSpace(normalizedTitle) &&
                seedByNormalizedTitle.TryGetValue(normalizedTitle, out var candidates) &&
                candidates.Count > 0)
            {
                var selected = candidates.Count == 1
                    ? candidates[0]
                    : SeedDurationProvider.SelectBestMatch(candidates, item.ReleaseYear, item.Developer);

                enriched.Add(item with
                {
                    TimeToBeatHastilyMinutes = null,
                    TimeToBeatNormallyMinutes = null,
                    TimeToBeatCompletelyMinutes = null,
                    MainStoryMinutes = selected.MainStoryMinutes,
                    ExplorerMinutes = selected.ExplorerMinutes,
                    CompletionistMinutes = selected.CompletionistMinutes,
                    DurationSource = "seed"
                });
                continue;
            }

            enriched.Add(item);
        }

        return enriched;
    }

    private static bool IsUsableLocalDuration(LocalGameDuration local)
    {
        if (string.Equals(local.DurationSource, "manual", StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        return local.DurationSyncedAtUtc is not null &&
               !(string.Equals(local.DurationSource, "igdb", StringComparison.OrdinalIgnoreCase) &&
                 local.MainStoryMinutes is null);
    }

    private sealed record LocalGameDuration(
        long IgdbId,
        int? MainStoryMinutes,
        int? ExplorerMinutes,
        int? CompletionistMinutes,
        string DurationSource,
        DateTimeOffset? DurationSyncedAtUtc);
}
