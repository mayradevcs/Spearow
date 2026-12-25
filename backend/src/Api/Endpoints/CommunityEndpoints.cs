using System.Globalization;
using System.Security.Claims;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Endpoints;

public static class CommunityEndpoints
{
    private const int MaxCommunityUsers = 100;
    private static readonly CultureInfo PtBrCulture = CultureInfo.GetCultureInfo("pt-BR");

    public static void MapCommunityEndpoints(this RouteGroupBuilder api)
    {
        api.MapGet("/friends", GetFriendsAsync)
            .RequireRateLimiting("api-read");

        api.MapDelete("/friends/{friendId:guid}", RemoveFriendAsync)
            .RequireRateLimiting("api-write");
    }

    private static async Task<Ok<List<FriendActivityDto>>> GetFriendsAsync(
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);
        var today = DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime);

        var friendships = await db.Friendships
            .AsNoTracking()
            .Where(f => f.RequesterId == userId || f.AddresseeId == userId)
            .Select(f => new
            {
                f.Id,
                f.RequesterId,
                f.AddresseeId,
                f.Status
            })
            .ToListAsync(ct);

        var relationByUserId = friendships
            .OrderByDescending(f => f.Status == FriendshipStatus.Accepted)
            .DistinctBy(f => f.RequesterId == userId ? f.AddresseeId : f.RequesterId)
            .ToDictionary(
            f => f.RequesterId == userId ? f.AddresseeId : f.RequesterId,
            f =>
            {
                if (f.Status == FriendshipStatus.Accepted)
                {
                    return (Status: FriendshipRelationStatus.Accepted, Id: (Guid?)f.Id);
                }

                return f.RequesterId == userId
                    ? (Status: FriendshipRelationStatus.OutgoingPending, Id: (Guid?)f.Id)
                    : (Status: FriendshipRelationStatus.IncomingPending, Id: (Guid?)f.Id);
            });

        var acceptedFriendIds = relationByUserId
            .Where(kv => kv.Value.Status == FriendshipRelationStatus.Accepted)
            .Select(kv => kv.Key)
            .ToHashSet();

        var relatedUserIds = relationByUserId.Keys.ToList();

        var otherUsers = await db.Users
            .AsNoTracking()
            .Where(u => u.Id != userId &&
                (acceptedFriendIds.Contains(u.Id) ||
                 (u.IsProfilePublic && u.IsListedInDiscover &&
                  (u.AllowFriendRequests || relatedUserIds.Contains(u.Id)))))
            .OrderByDescending(u => acceptedFriendIds.Contains(u.Id))
            .ThenBy(u => u.DisplayName)
            .ThenBy(u => u.Id)
            .Take(Math.Max(MaxCommunityUsers, acceptedFriendIds.Count))
            .Select(u => new
            {
                u.Id,
                u.DisplayName,
                u.Username,
                u.FavoritePlatform,
                u.OwnedPlatforms,
                u.ShowActivityToFriends
            })
            .ToListAsync(ct);

        otherUsers = otherUsers
            .OrderBy(u => u.DisplayName, StringComparer.Ordinal)
            .ThenBy(u => u.Id)
            .ToList();

        if (otherUsers.Count == 0)
        {
            return TypedResults.Ok<List<FriendActivityDto>>([]);
        }

        var otherUserIds = otherUsers.Where(u => u.ShowActivityToFriends).Select(u => u.Id).ToList();

        var otherUserGames = await db.UserGames
            .AsNoTracking()
            .Where(ug => otherUserIds.Contains(ug.UserId))
            .Join(
                db.Games.AsNoTracking(),
                ug => ug.GameId,
                g => g.Id,
                (ug, g) => new
                {
                    ug.UserId,
                    ug.Status,
                    ug.UpdatedAt,
                    GameTitle = g.Title,
                    GameGenres = g.Genres
                })
            .ToListAsync(ct);

        var acceptedFriendIdList = otherUserIds.Where(acceptedFriendIds.Contains).ToList();
        var friendSessions = acceptedFriendIdList.Count == 0
            ? []
            : await db.GameSessions
                .AsNoTracking()
                .Where(s => acceptedFriendIdList.Contains(s.UserId))
                .Join(
                    db.Games.AsNoTracking(),
                    s => s.GameId,
                    g => g.Id,
                    (s, g) => new
                    {
                        s.UserId,
                        s.DurationMinutes,
                        s.CheckpointNote,
                        s.PlayedAt,
                        GameTitle = g.Title,
                        GameGenres = g.Genres
                    })
                .ToListAsync(ct);

        var gamesByUser = otherUserGames.ToLookup(x => x.UserId);
        var sessionsByUser = friendSessions.ToLookup(x => x.UserId);

        var result = otherUsers.Select(u =>
        {
            var hasRelation = relationByUserId.TryGetValue(u.Id, out var relation);
            var friendshipStatus = hasRelation ? relation.Status : FriendshipRelationStatus.None;
            var friendshipId = hasRelation ? relation.Id : null;
            var isFriend = friendshipStatus == FriendshipRelationStatus.Accepted;

            var userSessions = sessionsByUser[u.Id]
                .OrderByDescending(s => s.PlayedAt)
                .ToList();
            var userGames = gamesByUser[u.Id];

            var latestSession = isFriend ? userSessions.FirstOrDefault() : null;
            var activeOrPlayedUserGame = userGames
                .Where(ug => ug.Status is GameStatus.Playing or GameStatus.Completed or GameStatus.Paused)
                .OrderByDescending(ug => ug.Status == GameStatus.Playing)
                .ThenByDescending(ug => ug.UpdatedAt)
                .FirstOrDefault();

            if (latestSession is not null || activeOrPlayedUserGame is not null)
            {
                var gameTitle = latestSession?.GameTitle
                    ?? activeOrPlayedUserGame?.GameTitle
                    ?? string.Empty;
                var gameGenre = latestSession?.GameGenres.FirstOrDefault()
                    ?? activeOrPlayedUserGame?.GameGenres.FirstOrDefault();

                var todayMinutes = isFriend
                    ? userSessions
                        .Where(s => DateOnly.FromDateTime(s.PlayedAt.UtcDateTime) == today)
                        .Sum(s => s.DurationMinutes)
                    : 0;

                var activityText = isFriend
                    ? (!string.IsNullOrWhiteSpace(latestSession?.CheckpointNote)
                        ? latestSession.CheckpointNote!
                        : "Último jogado")
                    : "Jogando recentemente";

                if (todayMinutes > 0)
                {
                    var hoursFormatted = Math.Round(todayMinutes / 60.0, 1).ToString("0.#", PtBrCulture);
                    activityText = $"{hoursFormatted} h hoje • {activityText}";
                }

                return new FriendActivityDto(
                    u.Id,
                    u.DisplayName,
                    u.Username,
                    isFriend,
                    gameTitle,
                    gameGenre,
                    null,
                    todayMinutes,
                    activityText,
                    friendshipStatus,
                    friendshipId);
            }

            var wantToPlayGame = userGames
                .Where(ug => ug.Status == GameStatus.WantToPlay)
                .OrderByDescending(ug => ug.UpdatedAt)
                .FirstOrDefault();

            if (wantToPlayGame is not null)
            {
                return new FriendActivityDto(
                    u.Id,
                    u.DisplayName,
                    u.Username,
                    isFriend,
                    $"Quer jogar: {wantToPlayGame.GameTitle}",
                    wantToPlayGame.GameGenres.FirstOrDefault(),
                    null,
                    0,
                    "Quer jogar",
                    friendshipStatus,
                    friendshipId);
            }

            var platform = !string.IsNullOrWhiteSpace(u.FavoritePlatform)
                ? u.FavoritePlatform.Trim()
                : u.OwnedPlatforms.FirstOrDefault(p => !string.IsNullOrWhiteSpace(p))?.Trim();

            return new FriendActivityDto(
                u.Id,
                u.DisplayName,
                u.Username,
                isFriend,
                !string.IsNullOrWhiteSpace(platform) ? $"Plataforma: {platform}" : "Sem atividade recente",
                null,
                null,
                0,
                !string.IsNullOrWhiteSpace(platform) ? "Plataforma" : string.Empty,
                friendshipStatus,
                friendshipId);
        }).ToList();

        return TypedResults.Ok(result);
    }

    private static async Task<NoContent> RemoveFriendAsync(
        Guid friendId,
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);
        var friendship = await db.Friendships
            .FirstOrDefaultAsync(f =>
                f.Status == FriendshipStatus.Accepted &&
                ((f.RequesterId == userId && f.AddresseeId == friendId) ||
                 (f.RequesterId == friendId && f.AddresseeId == userId)),
                ct);

        if (friendship is not null)
        {
            var relatedNotifications = await db.Notifications
                .Where(n => n.ReferenceId == friendship.Id)
                .ToListAsync(ct);

            db.Notifications.RemoveRange(relatedNotifications);
            db.Friendships.Remove(friendship);
            await db.SaveChangesAsync(ct);
        }

        return TypedResults.NoContent();
    }
}