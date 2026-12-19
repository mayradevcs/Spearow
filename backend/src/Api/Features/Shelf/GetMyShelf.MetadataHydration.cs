using Application.Abstractions;
using Application.Contracts;
using Domain.Entities;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace Api.Features.Shelf;

public static partial class GetMyShelf
{
    private const string HydrateCooldownPrefix = "igdb:shelf_hydrate_attempt:v2:";

    private sealed record GameSyncCandidate(
        Guid GameId,
        int IgdbId,
        string? CoverUrl,
        int ReleaseYear,
        DateTimeOffset? FirstReleaseDate,
        IReadOnlyCollection<string> Genres,
        IReadOnlyCollection<string> OfficialPlatforms,
        IReadOnlyCollection<string> Themes,
        string? Developer,
        string? Summary,
        string? FranchiseSlug,
        DateTimeOffset? DurationSyncedAtUtc,
        string? DurationSource,
        int? MainStoryMinutes);

    private static async Task<Dictionary<int, CatalogGameDto>> HydrateMetadataAsync(
        IReadOnlyCollection<GameSyncCandidate> candidates,
        DateTimeOffset nowUtc,
        bool shouldSyncAggregatedPlatforms,
        AppDbContext db,
        IGameCatalogProvider catalogProvider,
        IMemoryCache cache,
        ILoggerFactory loggerFactory,
        CancellationToken ct)
    {
        var hydratedByIgdbId = new Dictionary<int, CatalogGameDto>();
        var missingIgdbIds = candidates
            .Where(x => x.IgdbId > 0 && (
                (NeedsMetadataHydration(
                    x.CoverUrl,
                    x.ReleaseYear,
                    x.FirstReleaseDate,
                    nowUtc.Year,
                    x.Genres,
                    x.OfficialPlatforms,
                    x.Themes,
                    x.Developer,
                    x.Summary,
                    x.FranchiseSlug) &&
                 !cache.TryGetValue($"{HydrateCooldownPrefix}{x.IgdbId}", out _)) ||
                (shouldSyncAggregatedPlatforms &&
                 !cache.TryGetValue($"{IgdbCatalogService.PlatformSyncCooldownPrefix}{x.IgdbId}", out _))))
            .Select(x => x.IgdbId)
            .Distinct()
            .ToList();

        if (missingIgdbIds.Count > 0)
        {
            foreach (var id in missingIgdbIds)
            {
                cache.Set($"{HydrateCooldownPrefix}{id}", true, TimeSpan.FromHours(6));
            }

            try
            {
                var fetched = await catalogProvider.GetByIdsAsync(missingIgdbIds, ct);
                foreach (var dto in fetched)
                {
                    hydratedByIgdbId[dto.IgdbId] = dto;
                }

                foreach (var id in missingIgdbIds)
                {
                    cache.Set($"{IgdbCatalogService.PlatformSyncCooldownPrefix}{id}", true, TimeSpan.FromHours(12));
                }

                if (hydratedByIgdbId.Count > 0)
                {
                    var fetchedIgdbIds = hydratedByIgdbId.Keys.Select(id => (long)id).ToList();
                    var trackedGames = await db.Games
                        .Where(g => fetchedIgdbIds.Contains(g.IgdbId))
                        .ToListAsync(ct);

                    var hasChanges = false;
                    foreach (var game in trackedGames)
                    {
                        if (!hydratedByIgdbId.TryGetValue((int)game.IgdbId, out var dto))
                        {
                            continue;
                        }

                        var canonicalPlatforms = dto.Platforms is { Count: > 0 }
                            ? IgdbPlatformNormalizer.NormalizeLabels(dto.Platforms)
                            : null;
                        var mergedPlatforms = canonicalPlatforms is { Count: > 0 }
                            ? IgdbPlatformNormalizer.MergeCanonical(game.OfficialPlatforms, canonicalPlatforms)
                            : null;

                        var needsCover = string.IsNullOrWhiteSpace(game.CoverUrl) && !string.IsNullOrWhiteSpace(dto.CoverUrl);
                        var needsYear = game.ReleaseYear == 0 && dto.ReleaseYear is > 0;
                        var needsGenres = game.Genres.Count == 0 && dto.Genres is { Count: > 0 };
                        var needsPlatforms = shouldSyncAggregatedPlatforms
                            ? mergedPlatforms is { Count: > 0 } &&
                              !game.OfficialPlatforms.SequenceEqual(mergedPlatforms, StringComparer.OrdinalIgnoreCase)
                            : game.OfficialPlatforms.Count == 0 && canonicalPlatforms is { Count: > 0 };
                        var needsHastily = !game.TimeToBeatHastilyMinutes.HasValue && dto.TimeToBeatHastilyMinutes is > 0;
                        var needsNormally = !game.TimeToBeatNormallyMinutes.HasValue && dto.TimeToBeatNormallyMinutes is > 0;
                        var needsCompletely = !game.TimeToBeatCompletelyMinutes.HasValue && dto.TimeToBeatCompletelyMinutes is > 0;
                        var needsSummary = string.IsNullOrWhiteSpace(game.Summary) && !string.IsNullOrWhiteSpace(dto.Summary);
                        var needsDeveloper = string.IsNullOrWhiteSpace(game.Developer) && !string.IsNullOrWhiteSpace(dto.Developer);
                        var needsThemes = game.Themes.Count == 0 && dto.Themes is { Count: > 0 };
                        var needsFranchise = string.IsNullOrWhiteSpace(game.FranchiseSlug) &&
                            !string.IsNullOrWhiteSpace(dto.FranchiseSlug) &&
                            !string.IsNullOrWhiteSpace(dto.FranchiseName);
                        var needsFirstReleaseDate = dto.FirstReleaseDate.HasValue && game.FirstReleaseDate != dto.FirstReleaseDate;

                        var updatedPlatforms = shouldSyncAggregatedPlatforms
                            ? mergedPlatforms
                            : canonicalPlatforms;

                        if (needsCover || needsYear || needsGenres || needsPlatforms || needsHastily ||
                            needsNormally || needsCompletely || needsSummary || needsDeveloper || needsThemes || needsFranchise || needsFirstReleaseDate)
                        {
                            game.UpdateMetadata(
                                needsCover ? dto.CoverUrl : null,
                                needsYear ? dto.ReleaseYear : null,
                                needsGenres ? dto.Genres : null,
                                needsPlatforms ? updatedPlatforms : null,
                                needsHastily ? dto.TimeToBeatHastilyMinutes : null,
                                needsNormally ? dto.TimeToBeatNormallyMinutes : null,
                                needsCompletely ? dto.TimeToBeatCompletelyMinutes : null,
                                needsSummary ? dto.Summary : null,
                                needsDeveloper ? dto.Developer : null,
                                needsThemes ? dto.Themes : null,
                                gameModes: null,
                                franchiseSlug: needsFranchise ? dto.FranchiseSlug : null,
                                franchiseName: needsFranchise ? dto.FranchiseName : null,
                                firstReleaseDate: needsFirstReleaseDate ? dto.FirstReleaseDate : null);
                            hasChanges = true;
                        }
                    }

                    if (hasChanges)
                    {
                        await db.SaveChangesAsync(ct);
                    }
                }
            }
            catch (Exception ex) when (!ct.IsCancellationRequested)
            {
                var logger = loggerFactory.CreateLogger("Api.Features.Shelf.GetMyShelf");
                logger.LogWarning(
                    ex,
                    "Falha ao hidratar metadados na IGDB para {Count} jogos da estante. Mantendo dados locais.",
                    missingIgdbIds.Count);
                foreach (var id in missingIgdbIds)
                {
                    cache.Set($"{IgdbCatalogService.PlatformSyncCooldownPrefix}{id}", true, TimeSpan.FromMinutes(10));
                }
            }
        }

        return hydratedByIgdbId;
    }

    private static bool NeedsMetadataHydration(
        string? coverUrl,
        int releaseYear,
        DateTimeOffset? firstReleaseDate,
        int currentYear,
        IReadOnlyCollection<string> genres,
        IReadOnlyCollection<string> officialPlatforms,
        IReadOnlyCollection<string> themes,
        string? developer,
        string? summary,
        string? franchiseSlug) =>
        string.IsNullOrWhiteSpace(coverUrl) ||
        releaseYear == 0 ||
        (firstReleaseDate is null && (releaseYear == 0 || releaseYear >= currentYear)) ||
        genres.Count == 0 ||
        officialPlatforms.Count == 0 ||
        themes.Count == 0 ||
        string.IsNullOrWhiteSpace(developer) ||
        string.IsNullOrWhiteSpace(summary) ||
        string.IsNullOrWhiteSpace(franchiseSlug);
}
