using System.Security.Claims;
using Api.Endpoints;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

/// <summary>As DLCs marcadas nas runs de quem está logado.</summary>
public static class DlcMarks
{
    public sealed record Request(GameStatus Status, int? CompletedYear = null);

    public sealed record Mark(
        Guid UserGameId,
        Guid GameId,
        Guid RunId,
        long IgdbId,
        string Name,
        string? CoverUrl,
        int? ReleaseYear,
        string Platform,
        GameStatus Status,
        int? CompletedYear,
        int TotalMinutes,
        DateTimeOffset? LastPlayedAt,
        string? LastCheckpointNote,
        int LastSlotNumber);

    public sealed record Response(IReadOnlyList<Mark> Items);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapGet("/shelf/dlcs", ListAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-read");
        group.MapPut("/runs/{runId:guid}/dlcs/{igdbId:long}", SaveAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
        group.MapDelete("/runs/{runId:guid}/dlcs/{igdbId:long}", RemoveAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
    }

    public static async Task<Ok<Response>> ListAsync(ClaimsPrincipal user, AppDbContext db, CancellationToken ct) =>
        TypedResults.Ok(new Response(await LoadAsync(db, EndpointHelpers.GetUserId(user), ct)));

    public static async Task<Results<Ok<Response>, BadRequest<string>, NotFound>> SaveAsync(
        Guid runId,
        long igdbId,
        Request request,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);
        var owned = await db.UserGames
            .Where(ug => ug.UserId == userId)
            .SelectMany(ug => ug.Runs, (ug, run) => new { ug.GameId, Run = run })
            .FirstOrDefaultAsync(x => x.Run.Id == runId, ct);
        if (owned is null)
        {
            return TypedResults.NotFound();
        }

        var dlc = await FindForGameAsync(db, igdbId, owned.GameId, ct);
        if (dlc is null)
        {
            return TypedResults.NotFound();
        }

        var now = timeProvider.GetUtcNow();
        var mark = await db.RunDlcs.FirstOrDefaultAsync(m => m.CampaignRunId == runId && m.DlcId == dlc.Id, ct);
        if (mark is null)
        {
            mark = RunDlc.Create(owned.Run, dlc.Id, now);
            db.RunDlcs.Add(mark);
        }

        try
        {
            mark.ChangeStatus(owned.Run, request.Status, request.CompletedYear, dlc.ReleaseYear, now);
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }

        mark.AwardXp(await db.RunDlcs.AnyAsync(
            m => m.Id != mark.Id
                && m.DlcId == dlc.Id
                && m.XpAwarded != null
                && db.CampaignRuns.Any(r => r.Id == m.CampaignRunId
                    && db.UserGames.Any(u => u.Id == r.UserGameId && u.UserId == userId)),
            ct));

        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new Response(await LoadAsync(db, userId, ct)));
    }

    public static async Task<Results<NoContent, NotFound>> RemoveAsync(
        Guid runId,
        long igdbId,
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);
        var mark = await db.RunDlcs.FirstOrDefaultAsync(
            m => m.CampaignRunId == runId
                && db.Dlcs.Any(d => d.Id == m.DlcId && d.IgdbId == igdbId)
                && db.UserGames.Any(ug => ug.UserId == userId && ug.Runs.Any(r => r.Id == runId)),
            ct);
        if (mark is null)
        {
            return TypedResults.NotFound();
        }

        // As horas continuam no diário do jogo; só deixam de pertencer à DLC.
        var sessions = await db.GameSessions
            .Where(s => s.UserId == userId && s.CampaignRunId == runId && s.DlcId == mark.DlcId)
            .ToListAsync(ct);
        sessions.ForEach(s => s.DetachDlc());

        db.RunDlcs.Remove(mark);
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>A DLC de campanha visível que pertence a este jogo, ou nulo.</summary>
    internal static async Task<Dlc?> FindForGameAsync(AppDbContext db, long igdbId, Guid gameId, CancellationToken ct)
    {
        var gameIgdbId = await db.Games.Where(g => g.Id == gameId).Select(g => g.IgdbId).FirstOrDefaultAsync(ct);

        return await db.Dlcs.AsNoTracking().FirstOrDefaultAsync(
            d => d.IgdbId == igdbId
                && d.Kind == DlcKind.Campaign
                && !d.IsHidden
                && (d.ParentIgdbId == gameIgdbId || d.AlsoInIgdbIds.Contains(gameIgdbId)),
            ct);
    }

    internal static async Task<List<Mark>> LoadAsync(AppDbContext db, Guid userId, CancellationToken ct)
    {
        var rows = await (
                from ug in db.UserGames.AsNoTracking()
                where ug.UserId == userId
                from run in ug.Runs
                join mark in db.RunDlcs on run.Id equals mark.CampaignRunId
                join dlc in db.Dlcs on mark.DlcId equals dlc.Id
                select new { UserGameId = ug.Id, ug.GameId, run.Platform, Mark = mark, Dlc = dlc })
            .ToListAsync(ct);

        var allSessions = await db.GameSessions.AsNoTracking()
            .Where(s => s.UserId == userId)
            .Select(s => new { s.Id, s.GameId, s.CampaignRunId, s.DlcId, s.DurationMinutes, s.PlayedAt, s.CheckpointNote })
            .ToListAsync(ct);
        // O número do save é o do diário do jogo: conta os do jogo base e os das DLCs juntos.
        var slotNumbers = allSessions
            .GroupBy(s => s.GameId)
            .SelectMany(g => g.OrderBy(s => s.PlayedAt).ThenBy(s => s.Id).Select((s, i) => (s.Id, Number: i + 1)))
            .ToDictionary(x => x.Id, x => x.Number);
        var sessions = allSessions
            .Where(s => s.DlcId != null)
            .ToLookup(s => (s.CampaignRunId, s.DlcId!.Value));

        return rows
            .OrderBy(x => x.Mark.CreatedAtUtc)
            .ThenBy(x => x.Mark.Id)
            .Select(x =>
            {
                var played = sessions[(x.Mark.CampaignRunId, x.Dlc.Id)]
                    .OrderByDescending(s => s.PlayedAt)
                    .ThenByDescending(s => s.Id)
                    .ToList();
                return new Mark(
                    x.UserGameId,
                    x.GameId,
                    x.Mark.CampaignRunId,
                    x.Dlc.IgdbId,
                    x.Dlc.Name,
                    x.Dlc.CoverUrl,
                    x.Dlc.ReleaseYear,
                    x.Platform,
                    x.Mark.Status,
                    x.Mark.CompletedYear,
                    played.Sum(s => s.DurationMinutes),
                    played.FirstOrDefault()?.PlayedAt,
                    played.Select(s => s.CheckpointNote).FirstOrDefault(n => !string.IsNullOrWhiteSpace(n)),
                    played.Count > 0 ? slotNumbers[played[0].Id] : 0);
            })
            .ToList();
    }
}
