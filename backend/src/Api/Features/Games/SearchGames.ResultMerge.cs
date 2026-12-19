using System.Globalization;
using Application.Contracts;
using Domain.Entities;
using Domain.Services;
using Infrastructure.ExternalApis.Igdb;

namespace Api.Features.Games;

public static partial class SearchGames
{
    private const int IgdbRemakeGameType = 8;

    private static List<CatalogGameDto> MergeResults(
        IReadOnlyList<CatalogGameDto> localResults,
        IReadOnlyList<CatalogGameDto> rawExternalResults,
        bool hasRemakeIntent,
        DateTimeOffset now)
    {
        var externalResults = rawExternalResults
            .Where(IsEligibleExternalItem)
            .Select(item => item with
            {
                IsUnreleased = ResolveIsUnreleased(item.FirstReleaseDate, item.IsUnreleased, now)
            })
            .ToList();

        var externalByIgdbId = externalResults
            .Where(e => e.IgdbId > 0)
            .DistinctBy(e => e.IgdbId)
            .ToDictionary(e => e.IgdbId);

        var merged = new List<CatalogGameDto>(localResults.Count + externalResults.Count);
        var seenIgdbIds = new HashSet<int>();
        var seenTitleKeys = new HashSet<string>(StringComparer.Ordinal);
        var seenSlugs = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        // Mantém jogos locais primeiro para não perder badges/runs da estante
        foreach (var local in localResults)
        {
            if (!TryRegisterSeen(local, seenIgdbIds, seenTitleKeys, seenSlugs))
            {
                continue;
            }

            var enrichedLocal = externalByIgdbId.TryGetValue(local.IgdbId, out var extMatch)
                ? MergeLocalWithExternalMetadata(local, extMatch, now)
                : local;

            merged.Add(enrichedLocal);
        }

        foreach (var item in externalResults)
        {
            if (!TryRegisterSeen(item, seenIgdbIds, seenTitleKeys, seenSlugs))
            {
                continue;
            }

            merged.Add(item);
        }

        if (hasRemakeIntent && merged.Count > 1)
        {
            merged = merged
                .OrderBy(item =>
                {
                    if (item.GameType == IgdbRemakeGameType) return 0;
                    if (item.Title.Contains("remake", StringComparison.OrdinalIgnoreCase)) return 1;
                    return 2;
                })
                .ToList();
        }

        return merged;
    }

    private static bool TryRegisterSeen(
        CatalogGameDto item,
        HashSet<int> seenIgdbIds,
        HashSet<string> seenTitleKeys,
        HashSet<string> seenSlugs)
    {
        var titleKey = BuildTitleDedupeKey(item.Title, item.ReleaseYear);
        var slug = item.Slug?.Trim() ?? string.Empty;

        if ((item.IgdbId > 0 && seenIgdbIds.Contains(item.IgdbId)) ||
            (!string.IsNullOrEmpty(titleKey) && seenTitleKeys.Contains(titleKey)) ||
            (!string.IsNullOrEmpty(slug) && seenSlugs.Contains(slug)))
        {
            return false;
        }

        if (item.IgdbId > 0) seenIgdbIds.Add(item.IgdbId);
        if (!string.IsNullOrEmpty(titleKey)) seenTitleKeys.Add(titleKey);
        if (!string.IsNullOrEmpty(slug)) seenSlugs.Add(slug);

        return true;
    }

    private static bool IsEligibleExternalItem(CatalogGameDto item)
    {
        if (item.VersionParentId is > 0)
        {
            return false;
        }

        if (item.GameType.HasValue && !GameEditionFilter.IsAllowedIgdbGameType(item.GameType.Value))
        {
            return false;
        }

        return !GameEditionFilter.IsCommercialEditionTitle(item.Title);
    }

    private static bool ResolveIsUnreleased(DateTimeOffset? firstReleaseDate, bool fallbackFlag, DateTimeOffset now) =>
        Game.IsReleaseDateInFuture(firstReleaseDate, now) ||
        (firstReleaseDate is null && fallbackFlag);

    private static string BuildTitleDedupeKey(string? title, int? releaseYear)
    {
        var titleKey = GameEditionFilter.NormalizeTitleKey(title);
        return string.IsNullOrEmpty(titleKey)
            ? string.Empty
            : $"{titleKey}|{releaseYear?.ToString(CultureInfo.InvariantCulture) ?? "unknown"}";
    }

    private static CatalogGameDto MergeLocalWithExternalMetadata(
        CatalogGameDto local,
        CatalogGameDto external,
        DateTimeOffset now)
    {
        var effectiveFirstReleaseDate = local.FirstReleaseDate ?? external.FirstReleaseDate;
        return local with
        {
            CoverUrl = string.IsNullOrWhiteSpace(local.CoverUrl) ? external.CoverUrl : local.CoverUrl,
            ReleaseYear = local.ReleaseYear ?? external.ReleaseYear,
            FirstReleaseDate = effectiveFirstReleaseDate,
            IsUnreleased = ResolveIsUnreleased(effectiveFirstReleaseDate, local.IsUnreleased || external.IsUnreleased, now),
            Genres = local.Genres is { Count: > 0 } ? local.Genres : external.Genres,
            Platforms = IgdbPlatformNormalizer.MergeCanonical(local.Platforms, external.Platforms),
            Summary = string.IsNullOrWhiteSpace(local.Summary) ? external.Summary : local.Summary,
            Developer = string.IsNullOrWhiteSpace(local.Developer) ? external.Developer : local.Developer,
            Themes = local.Themes is { Count: > 0 } ? local.Themes : external.Themes,
            GameType = local.GameType ?? external.GameType,
            FranchiseSlug = string.IsNullOrWhiteSpace(local.FranchiseSlug) ? external.FranchiseSlug : local.FranchiseSlug,
            FranchiseName = string.IsNullOrWhiteSpace(local.FranchiseName) ? external.FranchiseName : local.FranchiseName,
            CriticRating = local.CriticRating ?? external.CriticRating,
            CollectionName = string.IsNullOrWhiteSpace(local.CollectionName) ? external.CollectionName : local.CollectionName
        };
    }
}