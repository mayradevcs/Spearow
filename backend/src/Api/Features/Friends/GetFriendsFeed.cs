using Api.Endpoints;
using System.Security.Claims;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Friends;

/// <summary>
/// Atividades recentes dos amigos aceitos, derivadas do estado atual da estante e das sessões.
/// </summary>
public static class GetFriendsFeed
{
    private const int MaxItems = 50;

    public const string AddedToWantToPlay = "AddedToWantToPlay";
    public const string LoggedSession = "LoggedSession";
    public const string CompletedGame = "CompletedGame";

    public sealed record Activity(
        Guid UserId,
        string DisplayName,
        string Username,
        string? AvatarUrl,
        Guid GameId,
        string GameTitle,
        string? CoverUrl,
        string Action,
        DateTimeOffset OccurredAtUtc);

    public sealed record Response(IReadOnlyList<Activity> Items);

    private sealed record Event(Guid UserId, Guid GameId, string Action, DateTimeOffset OccurredAtUtc);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapGet("/friends/feed", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-read");
    }

    public static async Task<Ok<Response>> HandleAsync(
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);

        var friendIds = await db.Friendships
            .AsNoTracking()
            .Where(f => f.Status == FriendshipStatus.Accepted &&
                        (f.RequesterId == userId || f.AddresseeId == userId))
            .Select(f => f.RequesterId == userId ? f.AddresseeId : f.RequesterId)
            .ToListAsync(ct);

        friendIds = await db.Users
            .AsNoTracking()
            .Where(u => friendIds.Contains(u.Id) && u.ShowActivityToFriends)
            .Select(u => u.Id)
            .ToListAsync(ct);

        if (friendIds.Count == 0)
        {
            return TypedResults.Ok(new Response([]));
        }

        var sessions = await db.GameSessions
            .AsNoTracking()
            .Where(s => friendIds.Contains(s.UserId))
            .OrderByDescending(s => s.PlayedAt)
            .Take(MaxItems)
            .Select(s => new Event(s.UserId, s.GameId, LoggedSession, s.PlayedAt))
            .ToListAsync(ct);

        var completions = await db.UserGames
            .AsNoTracking()
            .Where(ug => friendIds.Contains(ug.UserId))
            .SelectMany(
                ug => ug.Runs.Where(r => r.Status == GameStatus.Completed && r.CompletedAtUtc != null),
                (ug, r) => new { ug.UserId, ug.GameId, r.CompletedAtUtc })
            .OrderByDescending(x => x.CompletedAtUtc)
            .Take(MaxItems)
            .ToListAsync(ct);

        var wantToPlay = await db.UserGames
            .AsNoTracking()
            .Where(ug => friendIds.Contains(ug.UserId) && ug.Status == GameStatus.WantToPlay)
            .OrderByDescending(ug => ug.UpdatedAt)
            .Take(MaxItems)
            .Select(ug => new Event(ug.UserId, ug.GameId, AddedToWantToPlay, ug.UpdatedAt))
            .ToListAsync(ct);

        var events = sessions
            .Concat(completions.Select(x => new Event(x.UserId, x.GameId, CompletedGame, x.CompletedAtUtc!.Value)))
            .Concat(wantToPlay)
            .OrderByDescending(e => e.OccurredAtUtc)
            .Take(MaxItems)
            .ToList();

        var userIds = events.Select(e => e.UserId).Distinct().ToList();
        var users = await db.Users
            .AsNoTracking()
            .Where(u => userIds.Contains(u.Id))
            .Select(u => new { u.Id, u.DisplayName, u.Username, u.AvatarUrl })
            .ToDictionaryAsync(u => u.Id, ct);

        var gameIds = events.Select(e => e.GameId).Distinct().ToList();
        var games = await db.Games
            .AsNoTracking()
            .Where(g => gameIds.Contains(g.Id))
            .Select(g => new { g.Id, g.Title, g.CoverUrl })
            .ToDictionaryAsync(g => g.Id, ct);

        var items = events
            .Select(e =>
            {
                var friend = users[e.UserId];
                var game = games[e.GameId];
                return new Activity(
                    friend.Id,
                    friend.DisplayName,
                    friend.Username,
                    friend.AvatarUrl,
                    game.Id,
                    game.Title,
                    string.IsNullOrWhiteSpace(game.CoverUrl) ? null : game.CoverUrl,
                    e.Action,
                    e.OccurredAtUtc.ToUniversalTime());
            })
            .ToList();

        return TypedResults.Ok(new Response(items));
    }
}
