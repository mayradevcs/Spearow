using Api.Features.Games;
using Api.Endpoints;
using Api.Features.Profile;
using System.Security.Claims;
using Application.Contracts;
using Domain.Entities;
using Domain.Enums;
using Domain.Services;
using Infrastructure.Data;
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
        bool IsUnreleased = false,
        DateTimeOffset? PauseNoteAt = null,
        bool NoteFromSlot = false,
        int NoteSlotNumber = 0,
        DateTimeOffset? NoteSlotDate = null,
        string? BannerUrl = null,
        IReadOnlyList<string>? GameModes = null) : IPublicShelfItem;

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
        var userId = EndpointHelpers.GetUserId(user);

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
            .Select(s => new { s.Id, s.GameId, s.CampaignRunId, s.DurationMinutes, s.PlayedAt, s.CheckpointNote, s.DlcId })
            .ToListAsync(ct);

        var minutesByRunId = rawSessions
            .Where(s => s.CampaignRunId.HasValue)
            .GroupBy(s => s.CampaignRunId!.Value)
            .ToDictionary(g => g.Key, g => g.Sum(s => s.DurationMinutes));

        var sessionAggregates = rawSessions
            .GroupBy(s => s.GameId)
            .ToDictionary(
                group => group.Key,
                group =>
                {
                    var ordered = group.OrderBy(s => s.PlayedAt).ThenBy(s => s.Id).ToList();
                    var lastBase = ordered.FindLastIndex(s => s.DlcId == null);
                    return new
                    {
                        NoteSlotNumber = lastBase + 1,
                        NoteSlotDate = lastBase < 0 ? (DateTimeOffset?)null : ordered[lastBase].PlayedAt,
                        TotalMinutes = group.Sum(s => s.DurationMinutes),
                        SessionCount = group.Count(),
                        LastSessionDate = (DateTimeOffset?)group.Max(s => s.PlayedAt),
                        LastSessionNote = lastBase < 0 ? null : ordered[lastBase].CheckpointNote
                    };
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
                    ug.PauseNoteAt,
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
                    g.GameModes,
                    g.MainStoryMinutes,
                    g.ExplorerMinutes,
                    g.CompletionistMinutes,
                    g.DurationSource,
                    g.BannerUrl
                })
            .ToListAsync(ct);

        var userGameIds = joined.Select(x => x.UserGameId).Distinct().ToList();
        var runRows = await db.CampaignRuns
                .AsNoTracking()
                .Where(r => userGameIds.Contains(r.UserGameId))
                .OrderBy(r => r.CreatedAtUtc)
                .ThenBy(r => r.Id)
                .Select(r => new
                {
                    r.UserGameId,
                    XpAwarded = r.XpAwarded ?? 0,
                    Dto = new CampaignRunDto(
                        r.Id,
                        r.Status == GameStatus.WantToPlay ? string.Empty : r.Platform,
                        r.Status,
                        r.CompletionTier,
                        r.CompletedYear,
                        r.IsReplay,
                        r.CreatedAtUtc,
                        r.CompletedAtUtc,
                        minutesByRunId.GetValueOrDefault(r.Id, 0))
                })
                .ToListAsync(ct);

        var runsByUserGameId = runRows
            .GroupBy(x => x.UserGameId)
            .ToDictionary(g => g.Key, g => g.Select(x => x.Dto).ToList());
        var xpByRunId = runRows.ToDictionary(x => x.Dto.Id, x => x.XpAwarded);

        var nowUtc = timeProvider.GetUtcNow();

        var items = joined
            .OrderByDescending(x => x.UpdatedAt)
            .Select(x =>
            {
                sessionAggregates.TryGetValue(x.GameId, out var agg);

                var igdbId = x.IgdbId.ToIgdbInt();
                var normalizedPlatforms = PlatformNormalizer.NormalizeLabels(x.OfficialPlatforms);
                var isQueued = x.Status == GameStatus.WantToPlay;
                var normalizedPlayedPlatform = isQueued ? null : PlatformNormalizer.NormalizePlayedPlatform(x.PlayedPlatform);
                var activePlatform = isQueued
                    ? string.Empty
                    : PlatformNormalizer.NormalizeUserPlatformOrDefault(x.PlayedPlatform ?? x.Platform);

                var runs = runsByUserGameId.TryGetValue(x.UserGameId, out var userGameRuns)
                    ? userGameRuns
                    : [];
                var registeredPlatforms = runs
                    .Select(r => r.Platform)
                    .Where(p => p.Length > 0)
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
                    isUnreleased,
                    x.PauseNoteAt,
                    x.LastCheckpointNote is not null && x.LastCheckpointNote == agg?.LastSessionNote,
                    agg?.NoteSlotNumber ?? 0,
                    agg?.NoteSlotDate,
                    x.BannerUrl,
                    x.GameModes);
            })
            .ToList();

        var progression = PlayerProgressionCalculator.Calculate(
            items.Select(item => new GameProgressionInput(
                item.GameId,
                item.Genres,
                item.Runs?.Select(run => new CompletedRunInput(
                    run.Platform,
                    run.Status,
                    run.CompletionTier,
                    xpByRunId[run.Id])).ToList())),
            await PlayerProgressionQuery.DlcXpAsync(db, userId, ct));

        return new Response(items, progression);
    }
}
