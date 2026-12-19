using System.Security.Claims;
using Application.Abstractions;
using Application.Contracts;
using Domain.Entities;
using Domain.Enums;
using Domain.Services;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace Api.Features.Shelf;

public static partial class GetMyShelf
{
    public sealed record ShelfItemResponse(
        Guid GameId,
        int IgdbId,
        string Title,
        string Slug,
        string? CoverUrl,
        GameStatus Status,
        string? LastCheckpointNote,
        DateTimeOffset UpdatedAt,
        int ReleaseYear = 0,
        IReadOnlyList<string>? Genres = null,
        int TotalMinutes = 0,
        int SessionCount = 0,
        string Platform = "PC",
        IReadOnlyList<string>? OfficialPlatforms = null,
        int? TimeToBeatHastilyMinutes = null,
        int? TimeToBeatNormallyMinutes = null,
        int? TimeToBeatCompletelyMinutes = null,
        string? Summary = null,
        string? Developer = null,
        int? CompletionYear = null,
        IReadOnlyList<string>? Themes = null,
        IReadOnlyList<string>? GameModes = null,
        string? PlayedPlatform = null,
        IReadOnlyList<string>? Platforms = null,
        DateTimeOffset? LastSessionDate = null,
        int? MainStoryMinutes = null,
        int? ExplorerMinutes = null,
        int? CompletionistMinutes = null,
        string? DurationSource = null,
        Guid? UserGameId = null,
        CompletionTier CompletionTier = CompletionTier.None,
        int ReplayCount = 0,
        IReadOnlyList<CampaignRunDto>? Runs = null,
        IReadOnlyList<string>? RegisteredPlatforms = null,
        string? FranchiseSlug = null,
        string? FranchiseName = null,
        DateTimeOffset? FirstReleaseDate = null,
        bool IsUnreleased = false);

    public sealed record Response(
        IReadOnlyList<ShelfItemResponse> Items,
        PlayerProgressionSummary Progression);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapGet("/shelf", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-read");
    }

    public static async Task<Ok<Response>> HandleAsync(
        ClaimsPrincipal user,
        AppDbContext db,
        IGameCatalogProvider catalogProvider,
        IGameDurationProvider durationProvider,
        TimeProvider timeProvider,
        IMemoryCache cache,
        ILoggerFactory loggerFactory,
        CancellationToken ct)
    {
        var rawUserId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(rawUserId, out var userId))
        {
            throw new UnauthorizedAccessException();
        }

        var rawSessions = await db.GameSessions
            .AsNoTracking()
            .Where(s => s.UserId == userId)
            .Select(s => new { s.GameId, s.CampaignRunId, s.DurationMinutes, s.PlayedAt })
            .ToListAsync(ct);

        var minutesByRunId = rawSessions
            .Where(s => s.CampaignRunId.HasValue)
            .GroupBy(s => s.CampaignRunId!.Value)
            .ToDictionary(g => g.Key, g => g.Sum(s => s.DurationMinutes));

        var sessionAggregates = rawSessions
            .GroupBy(s => s.GameId)
            .ToDictionary(
                group => group.Key,
                group => new
                {
                    TotalMinutes = group.Sum(s => s.DurationMinutes),
                    SessionCount = group.Count(),
                    LastSessionDate = (DateTimeOffset?)group.Max(s => s.PlayedAt)
                });

        var joined = await db.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == userId)
            .Join(
                db.Games.AsNoTracking(),
                ug => ug.GameId,
                g => g.Id,
                (ug, g) => new
                {
                    UserGameId = ug.Id,
                    ug.GameId,
                    IgdbId = (int)g.IgdbId,
                    g.Title,
                    g.Slug,
                    CoverUrl = string.IsNullOrWhiteSpace(g.CoverUrl) ? null : g.CoverUrl,
                    ug.Status,
                    ug.CompletionTier,
                    ug.LastCheckpointNote,
                    ug.UpdatedAt,
                    ug.Platform,
                    ug.PlayedPlatform,
                    ug.CompletionYear,
                    g.ReleaseYear,
                    g.FirstReleaseDate,
                    g.Genres,
                    g.OfficialPlatforms,
                    g.TimeToBeatHastilyMinutes,
                    g.TimeToBeatNormallyMinutes,
                    g.TimeToBeatCompletelyMinutes,
                    g.Summary,
                    g.Developer,
                    g.FranchiseSlug,
                    g.FranchiseName,
                    g.Themes,
                    g.MainStoryMinutes,
                    g.ExplorerMinutes,
                    g.CompletionistMinutes,
                    g.DurationSource,
                    g.DurationSyncedAtUtc
                })
            .ToListAsync(ct);

        var userGameIds = joined.Select(x => x.UserGameId).Distinct().ToList();
        var runsByUserGameId = userGameIds.Count == 0
            ? new Dictionary<Guid, List<CampaignRunDto>>()
            : (await db.CampaignRuns
                .AsNoTracking()
                .Where(r => userGameIds.Contains(r.UserGameId))
                .OrderBy(r => r.CreatedAtUtc)
                .ThenBy(r => r.Id)
                .Select(r => new
                {
                    r.UserGameId,
                    Dto = new CampaignRunDto(
                        r.Id,
                        r.Platform,
                        r.Status,
                        r.CompletionTier,
                        r.CompletedYear,
                        r.IsReplay,
                        r.CreatedAtUtc,
                        r.CompletedAtUtc,
                        minutesByRunId.GetValueOrDefault(r.Id, 0))
                })
                .ToListAsync(ct))
                .GroupBy(x => x.UserGameId)
                .ToDictionary(g => g.Key, g => g.Select(x => x.Dto).ToList());

        var nowUtc = timeProvider.GetUtcNow();
        var shouldSyncAggregatedPlatforms = catalogProvider.SupportsAggregatedPlatforms;
        var syncCandidates = joined
            .Select(x => new GameSyncCandidate(
                x.GameId,
                x.IgdbId,
                x.CoverUrl,
                x.ReleaseYear,
                x.FirstReleaseDate,
                x.Genres,
                x.OfficialPlatforms,
                x.Themes,
                x.Developer,
                x.Summary,
                x.FranchiseSlug,
                x.DurationSyncedAtUtc,
                x.DurationSource,
                x.MainStoryMinutes))
            .ToList();
        var hydratedByIgdbId = await HydrateMetadataAsync(
            syncCandidates,
            nowUtc,
            shouldSyncAggregatedPlatforms,
            db,
            catalogProvider,
            cache,
            loggerFactory,
            ct);
        var syncedDurationsByGameId = await SyncDurationsAsync(
            syncCandidates,
            db,
            durationProvider,
            timeProvider,
            ct);

        var items = joined
            .OrderByDescending(x => x.UpdatedAt)
            .Select(x =>
            {
                sessionAggregates.TryGetValue(x.GameId, out var agg);
                hydratedByIgdbId.TryGetValue(x.IgdbId, out var hydrated);
                var hasSyncedDuration = syncedDurationsByGameId.TryGetValue(x.GameId, out var syncedDuration);

                var coverUrl = x.CoverUrl ?? hydrated?.CoverUrl;
                var releaseYear = x.ReleaseYear > 0 ? x.ReleaseYear : (hydrated?.ReleaseYear ?? 0);
                var genres = x.Genres.Count > 0 ? x.Genres : (hydrated?.Genres?.ToList() ?? []);
                var normalizedPlatforms = shouldSyncAggregatedPlatforms || x.OfficialPlatforms.Count == 0
                    ? IgdbPlatformNormalizer.MergeCanonical(x.OfficialPlatforms, hydrated?.Platforms)
                    : IgdbPlatformNormalizer.NormalizeLabels(x.OfficialPlatforms);
                var normalizedPlayedPlatform = IgdbPlatformNormalizer.NormalizeOptionalUserPlatform(x.PlayedPlatform);
                var ttbHastily = x.TimeToBeatHastilyMinutes ?? hydrated?.TimeToBeatHastilyMinutes;
                var ttbNormally = x.TimeToBeatNormallyMinutes ?? hydrated?.TimeToBeatNormallyMinutes;
                var ttbCompletely = x.TimeToBeatCompletelyMinutes ?? hydrated?.TimeToBeatCompletelyMinutes;
                var summary = !string.IsNullOrWhiteSpace(x.Summary) ? x.Summary : hydrated?.Summary;
                var developer = !string.IsNullOrWhiteSpace(x.Developer) ? x.Developer : hydrated?.Developer;
                var themes = x.Themes.Count > 0 ? x.Themes : (hydrated?.Themes?.ToList() ?? []);

                var runs = runsByUserGameId.TryGetValue(x.UserGameId, out var userGameRuns)
                    ? userGameRuns
                    : new List<CampaignRunDto>();
                var registeredPlatforms = runs
                    .Select(r => r.Platform)
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();

                var firstReleaseDate = x.FirstReleaseDate ?? hydrated?.FirstReleaseDate;
                var isUnreleased = Game.IsReleaseDateInFuture(firstReleaseDate, nowUtc);

                return new ShelfItemResponse(
                    x.GameId,
                    x.IgdbId,
                    x.Title,
                    x.Slug,
                    coverUrl,
                    x.Status,
                    x.LastCheckpointNote,
                    x.UpdatedAt,
                    releaseYear,
                    genres,
                    agg?.TotalMinutes ?? 0,
                    agg?.SessionCount ?? 0,
                    IgdbPlatformNormalizer.NormalizeUserPlatform(x.PlayedPlatform ?? x.Platform),
                    normalizedPlatforms,
                    ttbHastily,
                    ttbNormally,
                    ttbCompletely,
                    summary,
                    developer,
                    x.CompletionYear,
                    themes,
                    [],
                    normalizedPlayedPlatform,
                    normalizedPlatforms,
                    agg?.LastSessionDate,
                    hasSyncedDuration ? syncedDuration.MainStoryMinutes : x.MainStoryMinutes,
                    hasSyncedDuration ? syncedDuration.ExplorerMinutes : x.ExplorerMinutes,
                    hasSyncedDuration ? syncedDuration.CompletionistMinutes : x.CompletionistMinutes,
                    hasSyncedDuration ? syncedDuration.DurationSource : x.DurationSource,
                    x.UserGameId,
                    x.CompletionTier,
                    runs.Count(r => r.IsReplay),
                    runs,
                    registeredPlatforms,
                    !string.IsNullOrWhiteSpace(x.FranchiseSlug) ? x.FranchiseSlug : hydrated?.FranchiseSlug,
                    !string.IsNullOrWhiteSpace(x.FranchiseName) ? x.FranchiseName : hydrated?.FranchiseName,
                    firstReleaseDate,
                    isUnreleased);
            })
            .ToList();

        var progression = PlayerProgressionCalculator.Calculate(
            items.Select(item => new GameProgressionInput(
                item.GameId,
                item.Genres,
                item.MainStoryMinutes,
                item.ExplorerMinutes,
                item.CompletionistMinutes,
                item.Runs?.Select(run => new CompletedRunInput(
                    run.Platform,
                    run.Status,
                    run.CompletionTier,
                    run.CompletedYear,
                    run.CreatedAtUtc,
                    run.CompletedAtUtc)).ToList())));

        return TypedResults.Ok(new Response(items, progression));
    }
}
