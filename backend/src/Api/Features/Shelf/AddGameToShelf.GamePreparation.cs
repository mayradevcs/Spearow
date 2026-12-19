using Application.Abstractions;
using Application.Contracts;
using Domain.Entities;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

public static partial class AddGameToShelf
{
    private static async Task<(
        Game Game,
        DateTimeOffset Now,
        string CanonicalUserPlatform,
        string? CanonicalPlayedPlatform,
        int? EffectiveCompletedYear)> PrepareGameAsync(
        Request request,
        CatalogGameDto? catalogGame,
        AppDbContext db,
        IGameCatalogProvider catalogProvider,
        IGameDurationProvider durationProvider,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var shouldMergeAggregatedPlatforms = catalogProvider.SupportsAggregatedPlatforms;
        var canonicalOfficialPlatforms = IgdbPlatformNormalizer.NormalizeLabels(request.OfficialPlatforms ?? request.Platforms);
        var effectiveOfficialPlatforms = shouldMergeAggregatedPlatforms
            ? IgdbPlatformNormalizer.MergeCanonical(canonicalOfficialPlatforms, catalogGame?.Platforms)
            : (canonicalOfficialPlatforms.Count > 0
                ? canonicalOfficialPlatforms
                : IgdbPlatformNormalizer.NormalizeLabels(catalogGame?.Platforms));
        var effectiveSummary = string.IsNullOrWhiteSpace(request.Summary) ? catalogGame?.Summary : request.Summary;
        var effectiveDeveloper = string.IsNullOrWhiteSpace(request.Developer) ? catalogGame?.Developer : request.Developer;
        var effectiveThemes = request.Themes is { Count: > 0 } ? request.Themes : catalogGame?.Themes;
        var effectiveGenres = request.Genres is { Count: > 0 } ? request.Genres : catalogGame?.Genres;
        var effectiveFranchiseSlug = !string.IsNullOrWhiteSpace(request.FranchiseSlug)
            ? request.FranchiseSlug
            : catalogGame?.FranchiseSlug;
        var effectiveFranchiseName = !string.IsNullOrWhiteSpace(request.FranchiseName)
            ? request.FranchiseName
            : catalogGame?.FranchiseName;

        var rawPlatform = request.PlayedPlatform ?? request.Platform;
        var canonicalPlayedPlatform = IgdbPlatformNormalizer.NormalizeOptionalUserPlatform(rawPlatform)
            ?? (string.IsNullOrWhiteSpace(rawPlatform) ? null : rawPlatform.Trim());
        var canonicalUserPlatform = canonicalPlayedPlatform ?? "PC";
        var effectiveCompletedYear = request.CompletedYear ?? request.CompletionYear;

        var now = timeProvider.GetUtcNow();
        var game = await db.Games.FirstOrDefaultAsync(g => g.IgdbId == request.IgdbId, ct);
        var effectiveFirstReleaseDate =
            catalogGame?.FirstReleaseDate ??
            request.FirstReleaseDate ??
            game?.FirstReleaseDate;

        Game.EnsureStatusAllowed(effectiveFirstReleaseDate, request.Status, now);

        if (game is null)
        {
            game = Game.Create(
                request.IgdbId,
                request.Title,
                request.Slug,
                request.CoverUrl,
                request.ReleaseYear ?? catalogGame?.ReleaseYear,
                effectiveGenres,
                effectiveOfficialPlatforms,
                request.TimeToBeatHastilyMinutes,
                request.TimeToBeatNormallyMinutes,
                request.TimeToBeatCompletelyMinutes,
                effectiveSummary,
                effectiveDeveloper,
                effectiveThemes,
                gameModes: null,
                franchiseSlug: effectiveFranchiseSlug,
                franchiseName: effectiveFranchiseName,
                firstReleaseDate: effectiveFirstReleaseDate);
            db.Games.Add(game);
        }
        else
        {
            var updatedOfficialPlatforms = shouldMergeAggregatedPlatforms
                ? IgdbPlatformNormalizer.MergeCanonical(game.OfficialPlatforms, effectiveOfficialPlatforms)
                : effectiveOfficialPlatforms;

            game.UpdateMetadata(
                request.CoverUrl,
                request.ReleaseYear ?? catalogGame?.ReleaseYear,
                effectiveGenres,
                updatedOfficialPlatforms,
                request.TimeToBeatHastilyMinutes,
                request.TimeToBeatNormallyMinutes,
                request.TimeToBeatCompletelyMinutes,
                effectiveSummary,
                effectiveDeveloper,
                effectiveThemes,
                gameModes: null,
                franchiseSlug: effectiveFranchiseSlug,
                franchiseName: effectiveFranchiseName,
                firstReleaseDate: effectiveFirstReleaseDate);
        }

        if (game.NeedsDurationSync())
        {
            var estimate = await durationProvider.ResolveAsync(
                game.IgdbId,
                game.Title,
                game.ReleaseYear > 0 ? game.ReleaseYear : null,
                game.Developer,
                ct);

            game.ApplySyncedDurations(
                estimate?.MainStoryMinutes,
                estimate?.ExplorerMinutes,
                estimate?.CompletionistMinutes,
                estimate?.Source,
                now);
        }

        return (game, now, canonicalUserPlatform, canonicalPlayedPlatform, effectiveCompletedYear);
    }
}
