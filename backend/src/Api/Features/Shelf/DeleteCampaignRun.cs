using System.Security.Claims;
using Application.Contracts;
using Domain.Enums;
using Domain.Services;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

public static class DeleteCampaignRun
{
    public sealed record Response(
        Guid DeletedRunId,
        Guid UserGameId,
        Guid GameId,
        bool UserGameDeleted,
        int DeletedSessionsCount,
        string? Platform,
        GameStatus? Status,
        CompletionTier? CompletionTier,
        int? CompletedYear,
        int ReplayCount,
        IReadOnlyList<CampaignRunDto> Runs,
        IReadOnlyList<string> RegisteredPlatforms,
        PlayerProgressionSummary Progression);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapDelete("/runs/{runId:guid}", HandleByRunIdAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");

        group.MapDelete("/shelf/{userGameId:guid}/runs/{runId:guid}", HandleForUserGameAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
    }

    public static Task<Results<Ok<Response>, NotFound>> HandleByRunIdAsync(
        Guid runId,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct) =>
        DeleteRunCoreAsync(userGameId: null, runId, user, db, timeProvider, ct);

    public static Task<Results<Ok<Response>, NotFound>> HandleForUserGameAsync(
        Guid userGameId,
        Guid runId,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct) =>
        DeleteRunCoreAsync(userGameId, runId, user, db, timeProvider, ct);

    private static async Task<Results<Ok<Response>, NotFound>> DeleteRunCoreAsync(
        Guid? userGameId,
        Guid runId,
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

        var userGame = userGameId.HasValue
            ? await db.UserGames
                .Include(ug => ug.Runs)
                .FirstOrDefaultAsync(
                    ug => ug.UserId == userId && (ug.Id == userGameId.Value || ug.GameId == userGameId.Value),
                    ct)
            : await db.UserGames
                .Include(ug => ug.Runs)
                .FirstOrDefaultAsync(
                    ug => ug.UserId == userId && ug.Runs.Any(r => r.Id == runId),
                    ct);

        var targetRun = userGame?.Runs.FirstOrDefault(r => r.Id == runId);
        if (userGame is null || targetRun is null)
        {
            return TypedResults.NotFound();
        }

        var now = timeProvider.GetUtcNow();
        var isLastRun = userGame.Runs.Count == 1;
        int deletedSessionsCount;

        if (isLastRun)
        {
            var gameSessions = await db.GameSessions
                .Where(s => s.UserId == userId && s.GameId == userGame.GameId)
                .ToListAsync(ct);
            deletedSessionsCount = gameSessions.Count;
            if (gameSessions.Count > 0)
            {
                db.GameSessions.RemoveRange(gameSessions);
            }

            var legacyEntries = await db.UserGameEntries
                .Include(e => e.Logs)
                .Where(e => e.UserId == userId && e.GameId == userGame.GameId)
                .ToListAsync(ct);
            if (legacyEntries.Count > 0)
            {
                db.UserGameEntries.RemoveRange(legacyEntries);
            }

            db.CampaignRuns.Remove(targetRun);
            db.UserGames.Remove(userGame);
            await db.SaveChangesAsync(ct);
        }
        else
        {
            var runSessions = await db.GameSessions
                .Where(s => s.UserId == userId && s.CampaignRunId == targetRun.Id)
                .ToListAsync(ct);
            deletedSessionsCount = runSessions.Count;
            var deletedSessionIds = runSessions.Select(s => s.Id).ToHashSet();

            if (runSessions.Count > 0)
            {
                db.GameSessions.RemoveRange(runSessions);
            }

            userGame.RemoveRun(runId, now);
            db.CampaignRuns.Remove(targetRun);

            var remainingSessions = await db.GameSessions
                .AsNoTracking()
                .Where(s => s.UserId == userId && s.GameId == userGame.GameId)
                .Select(s => new { s.Id, s.PlayedAt, s.CheckpointNote })
                .ToListAsync(ct);

            var latestNonEmptyNote = remainingSessions
                .Where(s => !deletedSessionIds.Contains(s.Id))
                .OrderByDescending(s => s.PlayedAt)
                .ThenByDescending(s => s.Id)
                .Select(s => s.CheckpointNote)
                .FirstOrDefault(n => !string.IsNullOrWhiteSpace(n));

            userGame.SyncLastCheckpointNote(latestNonEmptyNote, now);

            await db.SaveChangesAsync(ct);
        }

        var progression = await PlayerProgressionQuery.ComputeForUserAsync(db, userId, ct);

        if (isLastRun)
        {
            return TypedResults.Ok(new Response(
                runId,
                userGame.Id,
                userGame.GameId,
                UserGameDeleted: true,
                DeletedSessionsCount: deletedSessionsCount,
                Platform: null,
                Status: null,
                CompletionTier: null,
                CompletedYear: null,
                ReplayCount: 0,
                Runs: [],
                RegisteredPlatforms: [],
                Progression: progression));
        }

        var minutesByRunId = (await db.GameSessions
            .AsNoTracking()
            .Where(s => s.UserId == userId && s.GameId == userGame.GameId && s.CampaignRunId != null)
            .Select(s => new { RunId = s.CampaignRunId!.Value, s.DurationMinutes })
            .ToListAsync(ct))
            .GroupBy(s => s.RunId)
            .ToDictionary(g => g.Key, g => g.Sum(s => s.DurationMinutes));

        var orderedRuns = userGame.Runs
            .OrderBy(r => r.CreatedAtUtc)
            .ThenBy(r => r.Id)
            .Select(r => new CampaignRunDto(
                r.Id,
                r.Platform,
                r.Status,
                r.CompletionTier,
                r.CompletedYear,
                r.IsReplay,
                r.CreatedAtUtc,
                r.CompletedAtUtc,
                minutesByRunId.GetValueOrDefault(r.Id, 0)))
            .ToList();

        var registeredPlatforms = orderedRuns
            .Select(r => r.Platform)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        return TypedResults.Ok(new Response(
            runId,
            userGame.Id,
            userGame.GameId,
            UserGameDeleted: false,
            DeletedSessionsCount: deletedSessionsCount,
            Platform: userGame.Platform,
            Status: userGame.Status,
            CompletionTier: userGame.CompletionTier,
            CompletedYear: userGame.CompletionYear,
            ReplayCount: userGame.ReplayCount,
            Runs: orderedRuns,
            RegisteredPlatforms: registeredPlatforms,
            Progression: progression));
    }
}
