using System.Globalization;
using System.Security.Claims;
using Api.Endpoints;
using Application.DTOs;
using Domain.Enums;
using Domain.Services;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Friends;

public static class GetFriends
{
    private const int MaxCommunityUsers = 100;
    private static readonly CultureInfo PtBrCulture = CultureInfo.GetCultureInfo("pt-BR");

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapGet("/friends", HandleAsync)
            .RequireRateLimiting("api-read");
    }

    private static async Task<Ok<List<FriendActivityDto>>> HandleAsync(
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);
        var today = ProductCalendar.DayOf(timeProvider.GetUtcNow());

        var friendships = await db.Friendships
            .AsNoTracking()
            .Where(f => f.RequesterId == userId || f.AddresseeId == userId)
            .Select(f => new FriendshipLink(f.Id, f.RequesterId, f.AddresseeId, f.Status))
            .ToListAsync(ct);

        var relationByUserId = FriendRelations.ByOtherUser(friendships, userId);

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
            // Quem não é amigo vê a fila, não o que está sendo jogado.
            var activeOrPlayedUserGame = !isFriend ? null : userGames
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

                var todayMinutes = userSessions
                    .Where(s => ProductCalendar.DayOf(s.PlayedAt) == today)
                    .Sum(s => s.DurationMinutes);

                var activityText = !string.IsNullOrWhiteSpace(latestSession?.CheckpointNote)
                    ? latestSession.CheckpointNote!
                    : "Último jogado";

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
                0,
                !string.IsNullOrWhiteSpace(platform) ? "Plataforma" : string.Empty,
                friendshipStatus,
                friendshipId);
        }).ToList();

        return TypedResults.Ok(result);
    }
}
