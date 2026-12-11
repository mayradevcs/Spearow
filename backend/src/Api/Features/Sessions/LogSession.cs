using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Sessions;

public static class LogSession
{
    public sealed record Request(
        [Range(1, int.MaxValue)] int IgdbId,
        [Required] string Title,
        [Required] string Slug,
        string? CoverUrl,
        int? ReleaseYear,
        [Range(15, 1440)] int DurationMinutes,
        DateTimeOffset? PlayedAt = null,
        [MaxLength(140)] string? CheckpointNote = null);

    public sealed record Response(
        Guid SessionId,
        Guid GameId,
        int IgdbId,
        string Title,
        int DurationMinutes,
        DateTimeOffset PlayedAt,
        string? CheckpointNote,
        GameStatus Status,
        string? LastCheckpointNote);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPost("/sessions", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<Created<Response>, BadRequest<string>>> HandleAsync(
        Request request,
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

        var playedAt = request.PlayedAt ?? timeProvider.GetUtcNow();

        try
        {
            var game = await db.Games.FirstOrDefaultAsync(g => g.IgdbId == request.IgdbId, ct);
            if (game is null)
            {
                game = Game.Create(
                    request.IgdbId,
                    request.Title,
                    request.Slug,
                    request.CoverUrl,
                    request.ReleaseYear);
                db.Games.Add(game);
            }

            var session = GameSession.Create(
                userId,
                game.Id,
                request.DurationMinutes,
                playedAt,
                request.CheckpointNote);
            db.GameSessions.Add(session);

            var userGame = await db.UserGames
                .FirstOrDefaultAsync(ug => ug.UserId == userId && ug.GameId == game.Id, ct);
            if (userGame is null)
            {
                userGame = UserGame.CreateInWantToPlay(userId, game.Id, playedAt);
                db.UserGames.Add(userGame);
            }

            userGame.OnSessionRecorded(request.CheckpointNote, playedAt);
            await db.SaveChangesAsync(ct);

            var response = new Response(
                session.Id,
                game.Id,
                (int)game.IgdbId,
                game.Title,
                session.DurationMinutes,
                session.PlayedAt,
                session.CheckpointNote,
                userGame.Status,
                userGame.LastCheckpointNote);

            return TypedResults.Created($"/api/sessions/{session.Id}", response);
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }
    }
}
