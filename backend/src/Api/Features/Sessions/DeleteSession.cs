using Api.Endpoints;
using System.Security.Claims;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Sessions;

public static class DeleteSession
{
    public sealed record Response(
        Guid DeletedSessionId,
        Guid GameId,
        int TotalMinutes,
        int SessionCount,
        string? LastCheckpointNote);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapDelete("/sessions/{sessionId:guid}", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<Ok<Response>, NotFound>> HandleAsync(
        Guid sessionId,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);

        var session = await db.GameSessions
            .FirstOrDefaultAsync(s => s.Id == sessionId && s.UserId == userId, ct);

        if (session is null)
        {
            return TypedResults.NotFound();
        }

        var gameId = session.GameId;
        var deletedNote = session.CheckpointNote;

        db.GameSessions.Remove(session);

        var remainingSessions = await db.GameSessions
            .AsNoTracking()
            .Where(s => s.UserId == userId && s.GameId == gameId && s.Id != sessionId)
            .Select(s => new
            {
                s.Id,
                s.PlayedAt,
                s.DurationMinutes,
                s.CheckpointNote,
                s.DlcId
            })
            .ToListAsync(ct);

        var totalMinutes = remainingSessions.Sum(s => s.DurationMinutes);
        var sessionCount = remainingSessions.Count;
        var latestNonEmptyNote = remainingSessions
            .Where(s => s.DlcId == null)
            .OrderByDescending(s => s.PlayedAt)
            .ThenByDescending(s => s.Id)
            .Select(s => s.CheckpointNote)
            .FirstOrDefault(n => !string.IsNullOrWhiteSpace(n));

        var userGame = await db.UserGames
            .FirstOrDefaultAsync(ug => ug.UserId == userId && ug.GameId == gameId, ct);

        if (userGame is not null && session.DlcId is null &&
            (userGame.Status != GameStatus.Paused || userGame.LastCheckpointNote == deletedNote))
        {
            userGame.SyncLastCheckpointNote(latestNonEmptyNote, timeProvider.GetUtcNow());
        }

        await db.SaveChangesAsync(ct);

        return TypedResults.Ok(new Response(
            sessionId,
            gameId,
            totalMinutes,
            sessionCount,
            userGame?.LastCheckpointNote ?? latestNonEmptyNote));
    }
}
