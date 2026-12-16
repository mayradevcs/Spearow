using System.Security.Claims;
using Application.Abstractions;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Sessions;

public static class GetGameSessions
{
    public sealed record SessionItem(
        Guid Id,
        Guid GameId,
        int DurationMinutes,
        DateTimeOffset PlayedAt,
        string? CheckpointNote,
        Guid? CampaignRunId = null);

    public sealed record Response(
        Guid GameId,
        string Title,
        string? CoverUrl,
        string Platform,
        GameStatus Status,
        string? LastCheckpointNote,
        int TotalMinutes,
        int SessionCount,
        List<SessionItem> Sessions,
        int? MainStoryMinutes = null,
        int? ExplorerMinutes = null,
        int? CompletionistMinutes = null,
        string? DurationSource = null);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapGet("/shelf/{gameId:guid}/sessions", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-read");
    }

    public static async Task<Results<Ok<Response>, NotFound>> HandleAsync(
        Guid gameId,
        ClaimsPrincipal user,
        AppDbContext db,
        IGameDurationProvider durationProvider,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var rawUserId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(rawUserId, out var userId))
        {
            throw new UnauthorizedAccessException();
        }

        var campaign = await db.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == userId && (ug.GameId == gameId || ug.Id == gameId))
            .Join(
                db.Games.AsNoTracking(),
                ug => ug.GameId,
                g => g.Id,
                (ug, g) => new
                {
                    ug.GameId,
                    g.Title,
                    CoverUrl = string.IsNullOrWhiteSpace(g.CoverUrl) ? null : g.CoverUrl,
                    ug.Platform,
                    ug.Status,
                    ug.LastCheckpointNote,
                    g.MainStoryMinutes,
                    g.ExplorerMinutes,
                    g.CompletionistMinutes,
                    g.DurationSource,
                    g.DurationSyncedAtUtc
                })
            .FirstOrDefaultAsync(ct);

        if (campaign is null)
        {
            return TypedResults.NotFound();
        }

        var mainStoryMinutes = campaign.MainStoryMinutes;
        var explorerMinutes = campaign.ExplorerMinutes;
        var completionistMinutes = campaign.CompletionistMinutes;
        var durationSource = campaign.DurationSource;

        var needsSync = campaign.DurationSyncedAtUtc is null ||
            (string.Equals(campaign.DurationSource, "igdb", StringComparison.OrdinalIgnoreCase) &&
             campaign.MainStoryMinutes is null);

        if (needsSync)
        {
            var trackedGame = await db.Games.FirstOrDefaultAsync(g => g.Id == campaign.GameId, ct);
            if (trackedGame is not null && trackedGame.NeedsDurationSync())
            {
                var estimate = await durationProvider.ResolveAsync(
                    trackedGame.IgdbId,
                    trackedGame.Title,
                    trackedGame.ReleaseYear > 0 ? trackedGame.ReleaseYear : null,
                    trackedGame.Developer,
                    ct);

                trackedGame.ApplySyncedDurations(
                    estimate?.MainStoryMinutes,
                    estimate?.ExplorerMinutes,
                    estimate?.CompletionistMinutes,
                    estimate?.Source,
                    timeProvider.GetUtcNow());

                await db.SaveChangesAsync(ct);
                mainStoryMinutes = trackedGame.MainStoryMinutes;
                explorerMinutes = trackedGame.ExplorerMinutes;
                completionistMinutes = trackedGame.CompletionistMinutes;
                durationSource = trackedGame.DurationSource;
            }
        }

        var rawSessions = await db.GameSessions
            .AsNoTracking()
            .Where(s => s.UserId == userId && s.GameId == campaign.GameId)
            .Select(s => new SessionItem(
                s.Id,
                s.GameId,
                s.DurationMinutes,
                s.PlayedAt,
                s.CheckpointNote,
                s.CampaignRunId))
            .ToListAsync(ct);

        var ordered = rawSessions
            .OrderBy(s => s.PlayedAt)
            .ThenBy(s => s.Id)
            .ToList();

        return TypedResults.Ok(new Response(
            campaign.GameId,
            campaign.Title,
            campaign.CoverUrl,
            string.IsNullOrWhiteSpace(campaign.Platform) ? "PC" : campaign.Platform,
            campaign.Status,
            campaign.LastCheckpointNote,
            ordered.Sum(s => s.DurationMinutes),
            ordered.Count,
            ordered,
            mainStoryMinutes,
            explorerMinutes,
            completionistMinutes,
            durationSource));
    }
}
