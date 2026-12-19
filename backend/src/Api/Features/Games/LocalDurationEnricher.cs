using Application.Contracts;
using Domain.Entities;
using Domain.Services;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Durations;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Games;

internal static class LocalDurationEnricher
{
    private const string ManualSource = "manual";
    private const string IgdbSource = "igdb";
    private const string SeedSource = "seed";

    public static async Task<IReadOnlyList<CatalogGameDto>> EnrichAsync(
        IReadOnlyList<CatalogGameDto> items,
        AppDbContext db,
        CancellationToken ct)
    {
        if (items.Count == 0)
        {
            return items;
        }

        var localGamesByIgdbId = await LoadLocalDurationsAsync(items, db, ct);

        var normalizedByIndex = new string?[items.Count];
        var pendingTitles = new HashSet<string>(StringComparer.Ordinal);

        for (var i = 0; i < items.Count; i++)
        {
            var item = items[i];
            if (item.IgdbId > 0 && localGamesByIgdbId.ContainsKey(item.IgdbId))
            {
                continue;
            }

            var normalized = GameTitleNormalizer.Normalize(item.Title);
            if (!string.IsNullOrWhiteSpace(normalized))
            {
                normalizedByIndex[i] = normalized;
                pendingTitles.Add(normalized);
            }
        }

        var seedByNormalizedTitle = await LoadSeedEntriesAsync(pendingTitles, db, ct);

        var enriched = new List<CatalogGameDto>(items.Count);
        for (var i = 0; i < items.Count; i++)
        {
            var item = items[i];

            if (item.IgdbId > 0 && localGamesByIgdbId.TryGetValue(item.IgdbId, out var local))
            {
                enriched.Add(ApplyDuration(
                    item,
                    local.MainStoryMinutes,
                    local.ExplorerMinutes,
                    local.CompletionistMinutes,
                    local.DurationSource));
                continue;
            }

            var normalizedTitle = normalizedByIndex[i];
            if (normalizedTitle is not null &&
                seedByNormalizedTitle.TryGetValue(normalizedTitle, out var candidates) &&
                candidates.Count > 0)
            {
                var selected = candidates.Count == 1
                    ? candidates[0]
                    : SeedDurationProvider.SelectBestMatch(candidates, item.ReleaseYear, item.Developer);

                enriched.Add(ApplyDuration(
                    item,
                    selected.MainStoryMinutes,
                    selected.ExplorerMinutes,
                    selected.CompletionistMinutes,
                    SeedSource));
                continue;
            }

            enriched.Add(item);
        }

        return enriched;
    }

    private static async Task<Dictionary<long, LocalGameDuration>> LoadLocalDurationsAsync(
        IReadOnlyList<CatalogGameDto> items,
        AppDbContext db,
        CancellationToken ct)
    {
        var igdbIds = items
            .Where(i => i.IgdbId > 0)
            .Select(i => (long)i.IgdbId)
            .Distinct()
            .ToList();

        if (igdbIds.Count == 0)
        {
            return [];
        }

        var rows = await db.Games
            .AsNoTracking()
            .Where(g => igdbIds.Contains(g.IgdbId) && g.DurationSource != null)
            .Select(g => new LocalGameDuration(
                g.IgdbId,
                g.MainStoryMinutes,
                g.ExplorerMinutes,
                g.CompletionistMinutes,
                g.DurationSource!,
                g.DurationSyncedAtUtc))
            .ToListAsync(ct);

        return rows
            .Where(IsUsableLocalDuration)
            .DistinctBy(g => g.IgdbId)
            .ToDictionary(g => g.IgdbId);
    }

    private static async Task<Dictionary<string, List<DurationCatalogEntry>>> LoadSeedEntriesAsync(
        IReadOnlyCollection<string> normalizedTitles,
        AppDbContext db,
        CancellationToken ct)
    {
        if (normalizedTitles.Count == 0)
        {
            return [];
        }

        var rows = await db.DurationCatalogEntries
            .AsNoTracking()
            .Where(e => normalizedTitles.Contains(e.NormalizedTitle) &&
                        (e.MainStoryMinutes != null || e.ExplorerMinutes != null || e.CompletionistMinutes != null))
            .ToListAsync(ct);

        return rows
            .GroupBy(e => e.NormalizedTitle, StringComparer.Ordinal)
            .ToDictionary(g => g.Key, g => g.ToList(), StringComparer.Ordinal);
    }

    private static CatalogGameDto ApplyDuration(
        CatalogGameDto item,
        int? mainStoryMinutes,
        int? explorerMinutes,
        int? completionistMinutes,
        string durationSource) =>
        item with
        {
            TimeToBeatHastilyMinutes = null,
            TimeToBeatNormallyMinutes = null,
            TimeToBeatCompletelyMinutes = null,
            MainStoryMinutes = mainStoryMinutes,
            ExplorerMinutes = explorerMinutes,
            CompletionistMinutes = completionistMinutes,
            DurationSource = durationSource
        };

    private static bool IsUsableLocalDuration(LocalGameDuration local)
    {
        if (string.Equals(local.DurationSource, ManualSource, StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        return local.DurationSyncedAtUtc is not null &&
               !(string.Equals(local.DurationSource, IgdbSource, StringComparison.OrdinalIgnoreCase) &&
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