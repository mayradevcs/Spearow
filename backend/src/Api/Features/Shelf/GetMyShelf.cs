using System.Security.Claims;
using Application.Contracts;
using Domain.Entities;
using Domain.Enums;
using Domain.Services;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

public static class GetMyShelf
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
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var rawUserId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(rawUserId, out var userId))
        {
            throw new UnauthorizedAccessException();
        }

        return TypedResults.Ok(await BuildResponseAsync(db, userId, timeProvider, ct));
    }

    internal static async Task<Response> BuildResponseAsync(
        AppDbContext db,
        Guid userId,
        TimeProvider timeProvider,
        CancellationToken ct)
    {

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
                    g.IgdbId,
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
                    g.DurationSource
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

        var items = joined
            .OrderByDescending(x => x.UpdatedAt)
            .Select(x =>
            {
                sessionAggregates.TryGetValue(x.GameId, out var agg);

                var igdbId = x.IgdbId > 0 && x.IgdbId <= int.MaxValue ? (int)x.IgdbId : 0;
                var normalizedPlatforms = IgdbPlatformNormalizer.NormalizeLabels(x.OfficialPlatforms);
                var normalizedPlayedPlatform = IgdbPlatformNormalizer.NormalizeOptionalUserPlatform(x.PlayedPlatform)
                    ?? (string.IsNullOrWhiteSpace(x.PlayedPlatform) ? null : x.PlayedPlatform.Trim());
                var rawActivePlatform = x.PlayedPlatform ?? x.Platform;
                var activePlatform = IgdbPlatformNormalizer.NormalizeOptionalUserPlatform(rawActivePlatform)
                    ?? (string.IsNullOrWhiteSpace(rawActivePlatform) ? "PC" : rawActivePlatform.Trim());

                var runs = runsByUserGameId.TryGetValue(x.UserGameId, out var userGameRuns)
                    ? userGameRuns
                    : [];
                var registeredPlatforms = runs
                    .Select(r => r.Platform)
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();

                var isUnreleased = Game.IsReleaseDateInFuture(x.FirstReleaseDate, nowUtc);

                return new ShelfItemResponse(
                    x.GameId,
                    igdbId,
                    x.Title,
                    x.Slug,
                    x.CoverUrl,
                    x.Status,
                    x.LastCheckpointNote,
                    x.UpdatedAt,
                    x.ReleaseYear,
                    x.Genres,
                    agg?.TotalMinutes ?? 0,
                    agg?.SessionCount ?? 0,
                    activePlatform,
                    normalizedPlatforms,
                    x.TimeToBeatHastilyMinutes,
                    x.TimeToBeatNormallyMinutes,
                    x.TimeToBeatCompletelyMinutes,
                    x.Summary,
                    x.Developer,
                    x.CompletionYear,
                    x.Themes,
                    [],
                    normalizedPlayedPlatform,
                    normalizedPlatforms,
                    agg?.LastSessionDate,
                    x.MainStoryMinutes,
                    x.ExplorerMinutes,
                    x.CompletionistMinutes,
                    x.DurationSource,
                    x.UserGameId,
                    x.CompletionTier,
                    runs.Count(r => r.IsReplay),
                    runs,
                    registeredPlatforms,
                    x.FranchiseSlug,
                    x.FranchiseName,
                    x.FirstReleaseDate,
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

        return new Response(items, progression);
    }
}
