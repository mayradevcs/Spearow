using Api.Features.Games;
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
        var effectiveSummary = string.IsNullOrWhiteSpace(catalogGame?.Summary) ? request.Summary : catalogGame.Summary;
        var effectiveDeveloper = string.IsNullOrWhiteSpace(catalogGame?.Developer) ? request.Developer : catalogGame.Developer;
        var effectiveThemes = catalogGame?.Themes is { Count: > 0 } ? catalogGame.Themes : request.Themes;
        var effectiveGenres = catalogGame?.Genres is { Count: > 0 } ? catalogGame.Genres : request.Genres;
        var effectiveFranchiseSlug = string.IsNullOrWhiteSpace(catalogGame?.FranchiseSlug)
            ? request.FranchiseSlug
            : catalogGame.FranchiseSlug;
        var effectiveFranchiseName = string.IsNullOrWhiteSpace(catalogGame?.FranchiseName)
            ? request.FranchiseName
            : catalogGame.FranchiseName;

        var rawPlatform = request.PlayedPlatform ?? request.Platform;
        var canonicalPlayedPlatform = IgdbPlatformNormalizer.NormalizeOptionalUserPlatform(rawPlatform)
            ?? (string.IsNullOrWhiteSpace(rawPlatform) ? null : rawPlatform.Trim());
        var canonicalUserPlatform = canonicalPlayedPlatform ?? "PC";
        var effectiveCompletedYear = request.CompletedYear ?? request.CompletionYear;

        var now = timeProvider.GetUtcNow();
        var game = await db.Games.FirstOrDefaultAsync(g => g.IgdbId == request.IgdbId, ct);
        var effectiveFirstReleaseDate =
            catalogGame?.FirstReleaseDate ??
            game?.FirstReleaseDate ??
            request.FirstReleaseDate;

        Game.EnsureStatusAllowed(effectiveFirstReleaseDate, request.Status, now);

        if (game is null)
        {
            game = Game.Create(
                request.IgdbId,
                catalogGame?.Title ?? request.Title,
                string.IsNullOrWhiteSpace(catalogGame?.Slug) ? request.Slug : catalogGame.Slug,
                catalogGame?.CoverUrl ?? request.CoverUrl,
                catalogGame?.ReleaseYear ?? request.ReleaseYear,
                effectiveGenres,
                effectiveOfficialPlatforms,
                catalogGame is null ? request.TimeToBeatHastilyMinutes : catalogGame.TimeToBeatHastilyMinutes,
                catalogGame is null ? request.TimeToBeatNormallyMinutes : catalogGame.TimeToBeatNormallyMinutes,
                catalogGame is null ? request.TimeToBeatCompletelyMinutes : catalogGame.TimeToBeatCompletelyMinutes,
                effectiveSummary,
                effectiveDeveloper,
                effectiveThemes,
                gameModes: null,
                franchiseSlug: effectiveFranchiseSlug,
                franchiseName: effectiveFranchiseName,
                firstReleaseDate: effectiveFirstReleaseDate);
            db.Games.Add(game);
        }
        else if (catalogGame is not null)
        {
            game.ApplyCatalog(catalogGame, shouldMergeAggregatedPlatforms);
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
