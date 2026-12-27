using Api.Endpoints;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Sessions;

public static class UpdateSession
{
    public sealed record Request(
        [Range(GameSession.MinDurationMinutes, GameSession.MaxDurationMinutes)] int DurationMinutes,
        [MaxLength(GameSession.MaxCheckpointLength)] string? CheckpointNote = null,
        DateTimeOffset? PlayedAt = null);

    public sealed record Response(
        Guid SessionId,
        Guid GameId,
        int DurationMinutes,
        DateTimeOffset PlayedAt,
        string? CheckpointNote,
        int TotalMinutes,
        int SessionCount,
        string? LastCheckpointNote);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPut("/sessions/{sessionId:guid}", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<Ok<Response>, BadRequest<string>, NotFound>> HandleAsync(
        Guid sessionId,
        Request request,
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

        var previousNote = session.CheckpointNote;

        try
        {
            if (request.PlayedAt is { } playedAt)
            {
                GameSession.EnsurePlayedAtAllowed(playedAt, timeProvider.GetUtcNow());
            }

            session.Update(request.DurationMinutes, request.CheckpointNote, request.PlayedAt);
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }

        var otherSessions = await db.GameSessions
            .AsNoTracking()
            .Where(s => s.UserId == userId && s.GameId == session.GameId && s.Id != session.Id)
            .Select(s => new
            {
                s.Id,
                s.PlayedAt,
                s.DurationMinutes,
                s.CheckpointNote,
                s.DlcId
            })
            .ToListAsync(ct);

        var allSessions = otherSessions
            .Append(new
            {
                session.Id,
                session.PlayedAt,
                session.DurationMinutes,
                session.CheckpointNote,
                session.DlcId
            })
            .ToList();

        var totalMinutes = allSessions.Sum(s => s.DurationMinutes);
        var sessionCount = allSessions.Count;
        var maxPlayedAt = allSessions.Max(s => s.PlayedAt);
        var latestNonEmptyNote = allSessions
            .Where(s => s.DlcId == null)
            .OrderByDescending(s => s.PlayedAt)
            .ThenByDescending(s => s.Id)
            .Select(s => s.CheckpointNote)
            .FirstOrDefault(n => !string.IsNullOrWhiteSpace(n));

        var userGame = await db.UserGames
            .FirstOrDefaultAsync(ug => ug.UserId == userId && ug.GameId == session.GameId, ct);

        if (userGame is not null && session.DlcId is null)
        {
            var preservePausedFarewell =
                userGame.Status == GameStatus.Paused &&
                userGame.LastCheckpointNote != previousNote &&
                userGame.UpdatedAt > maxPlayedAt;

            if (!preservePausedFarewell)
            {
                userGame.SyncLastCheckpointNote(latestNonEmptyNote, timeProvider.GetUtcNow());
            }
        }

        await db.SaveChangesAsync(ct);

        return TypedResults.Ok(new Response(
            session.Id,
            session.GameId,
            session.DurationMinutes,
            session.PlayedAt,
            session.CheckpointNote,
            totalMinutes,
            sessionCount,
            userGame?.LastCheckpointNote ?? latestNonEmptyNote));
    }
}
