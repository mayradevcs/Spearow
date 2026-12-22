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

        api.MapPost("/friends/{friendId:guid}", AddFriendAsync)
            .RequireRateLimiting("api-write");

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

        var friendIds = (await db.Friendships
            .AsNoTracking()
            .Where(f => f.RequesterId == userId)
            .Select(f => f.AddresseeId)
            .ToListAsync(ct))
            .ToHashSet();

        var otherUsers = await db.Users
            .AsNoTracking()
            .Where(u => u.Id != userId && (u.IsProfilePublic || friendIds.Contains(u.Id)))
            .OrderBy(u => u.DisplayName)
            .ThenBy(u => u.Id)
            .Take(MaxCommunityUsers)
            .Select(u => new
            {
                u.Id,
                u.DisplayName,
                u.Username,
                u.FavoritePlatform,
                u.OwnedPlatforms
            })
            .ToListAsync(ct);

        if (otherUsers.Count == 0)
        {
            return TypedResults.Ok<List<FriendActivityDto>>([]);
        }

        var otherUserIds = otherUsers.Select(u => u.Id).ToList();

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

        var otherSessions = await db.GameSessions
            .AsNoTracking()
            .Where(s => otherUserIds.Contains(s.UserId))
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
        var sessionsByUser = otherSessions.ToLookup(x => x.UserId);

        var result = otherUsers.Select(u =>
        {
            var isFriend = friendIds.Contains(u.Id);
            var userSessions = sessionsByUser[u.Id]
                .OrderByDescending(s => s.PlayedAt)
                .ToList();
            var userGames = gamesByUser[u.Id];

            var latestSession = userSessions.FirstOrDefault();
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

                var todayMinutes = userSessions
                    .Where(s => DateOnly.FromDateTime(s.PlayedAt.UtcDateTime) == today)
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
                    null,
                    todayMinutes,
                    activityText);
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
                    "Quer jogar");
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
                !string.IsNullOrWhiteSpace(platform) ? "Plataforma" : string.Empty);
        }).ToList();

        return TypedResults.Ok(result);
    }

    private static async Task<Results<NoContent, BadRequest<string>, NotFound>> AddFriendAsync(
        Guid friendId,
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);
        var targetExists = await db.Users.AnyAsync(u => u.Id == friendId, ct);
        if (!targetExists) return TypedResults.NotFound();

        var exists = await db.Friendships.AnyAsync(f => f.RequesterId == userId && f.AddresseeId == friendId, ct);
        if (exists) return TypedResults.NoContent();

        try
        {
            db.Friendships.Add(Friendship.Create(userId, friendId));
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }
    }

    private static async Task<NoContent> RemoveFriendAsync(
        Guid friendId,
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);
        var friendship = await db.Friendships
            .FirstOrDefaultAsync(f => f.RequesterId == userId && f.AddresseeId == friendId, ct);

        if (friendship is not null)
        {
            db.Friendships.Remove(friendship);
            await db.SaveChangesAsync(ct);
        }

        return TypedResults.NoContent();
    }
}