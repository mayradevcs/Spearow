using Api.Endpoints;
using System.Security.Claims;
using Api.Features.Games;
using Domain.Entities;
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
        Guid? CampaignRunId = null,
        long? DlcIgdbId = null,
        bool CanEdit = false);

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
        ICatalogRefresh catalogRefresh,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);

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
                    g.DurationSource
                })
            .FirstOrDefaultAsync(ct);

        if (campaign is null)
        {
            return TypedResults.NotFound();
        }

        catalogRefresh.Enqueue(campaign.GameId);

        var rawSessions = await db.GameSessions
            .AsNoTracking()
            .Where(s => s.UserId == userId && s.GameId == campaign.GameId)
            .Select(s => new SessionItem(
                s.Id,
                s.GameId,
                s.DurationMinutes,
                s.PlayedAt,
                s.CheckpointNote,
                s.CampaignRunId,
                db.Dlcs.Where(d => d.Id == s.DlcId).Select(d => (long?)d.IgdbId).FirstOrDefault()))
            .ToListAsync(ct);

        var now = timeProvider.GetUtcNow();
        var ordered = rawSessions
            .Select(s => s with { CanEdit = GameSession.IsEditable(s.PlayedAt, now) })
            .OrderBy(s => s.PlayedAt)
            .ThenBy(s => s.Id)
            .ToList();

        return TypedResults.Ok(new Response(
            campaign.GameId,
            campaign.Title,
            campaign.CoverUrl,
            campaign.Status == GameStatus.WantToPlay ? string.Empty : campaign.Platform,
            campaign.Status,
            campaign.LastCheckpointNote,
            ordered.Sum(s => s.DurationMinutes),
            ordered.Count,
            ordered,
            campaign.MainStoryMinutes,
            campaign.ExplorerMinutes,
            campaign.CompletionistMinutes,
            campaign.DurationSource));
    }
}
