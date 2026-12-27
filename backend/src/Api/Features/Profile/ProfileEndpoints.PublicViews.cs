using Api.Features.Friends;
using Api.Features.Games;
using Api.Features.Shelf;
using Application.DTOs;
using Domain.Enums;
using Domain.Services;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Profile;

public static partial class ProfileEndpoints
{
    private static async Task<PublicShelfResponseDto> BuildPublicShelfResponseAsync(
        AppDbContext db,
        Guid userId,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var shelf = await GetMyShelf.BuildResponseAsync(db, userId, timeProvider, ct);
        var sessions = (await db.GameSessions
            .AsNoTracking()
            .Where(s => s.UserId == userId)
            .Select(s => new { s.GameId, s.CampaignRunId, s.DurationMinutes, s.PlayedAt })
            .ToListAsync(ct))
            .ToLookup(s => s.GameId);

        var items = shelf.Items
            .Select(IPublicShelfItem (item) =>
            {
                if (item.Status is not (GameStatus.Playing or GameStatus.Paused))
                {
                    return item;
                }

                var runs = item.Runs ?? [];
                var currentRun = runs.LastOrDefault();

                var runSessions = sessions[item.GameId]
                    .Where(s => runs.Count <= 1 || s.CampaignRunId == currentRun?.Id)
                    .ToList();

                return new PublicShelfActiveGameDto(
                    item.GameId,
                    item.UserGameId,
                    item.Title,
                    item.CoverUrl,
                    item.Status,
                    item.LastCheckpointNote,
                    runSessions.Max(s => (DateTimeOffset?)s.PlayedAt),
                    runSessions.Count > 0 ? runSessions.Sum(s => s.DurationMinutes) : null,
                    item.Platform,
                    Math.Max(1, runs.Count),
                    currentRun?.IsReplay ?? false);
            })
            .ToList();

        return new PublicShelfResponseDto(items, shelf.Progression);
    }

    private static async Task<PublicShelfResponseDto> BuildPublicWishlistResponseAsync(
        AppDbContext db,
        Guid userId,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var rows = await db.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == userId && ug.Status == GameStatus.WantToPlay)
            .Join(
                db.Games.AsNoTracking(),
                ug => ug.GameId,
                g => g.Id,
                (ug, g) => new { Entry = ug, Game = g })
            .ToListAsync(ct);

        var now = timeProvider.GetUtcNow();
        var items = rows
            .OrderByDescending(x => x.Entry.UpdatedAt)
            .Select(IPublicShelfItem (x) =>
            {
                var officialPlatforms = PlatformNormalizer.NormalizeLabels(x.Game.OfficialPlatforms);

                return new GetMyShelf.ShelfItemResponse(
                    x.Game.Id,
                    x.Game.IgdbId.ToIgdbInt(),
                    x.Game.Title,
                    x.Game.Slug,
                    string.IsNullOrWhiteSpace(x.Game.CoverUrl) ? null : x.Game.CoverUrl,
                    x.Entry.Status,
                    LastCheckpointNote: null,
                    x.Entry.UpdatedAt,
                    ReleaseYear: x.Game.ReleaseYear,
                    Genres: x.Game.Genres,
                    Platform: string.Empty,
                    OfficialPlatforms: officialPlatforms,
                    TimeToBeatHastilyMinutes: x.Game.TimeToBeatHastilyMinutes,
                    TimeToBeatNormallyMinutes: x.Game.TimeToBeatNormallyMinutes,
                    TimeToBeatCompletelyMinutes: x.Game.TimeToBeatCompletelyMinutes,
                    Summary: x.Game.Summary,
                    Developer: x.Game.Developer,
                    Themes: x.Game.Themes,
                    PlayedPlatform: null,
                    Platforms: officialPlatforms,
                    MainStoryMinutes: x.Game.MainStoryMinutes,
                    ExplorerMinutes: x.Game.ExplorerMinutes,
                    CompletionistMinutes: x.Game.CompletionistMinutes,
                    DurationSource: x.Game.DurationSource,
                    UserGameId: x.Entry.Id,
                    RegisteredPlatforms: [],
                    FranchiseSlug: x.Game.FranchiseSlug,
                    FranchiseName: x.Game.FranchiseName,
                    FirstReleaseDate: x.Game.FirstReleaseDate,
                    IsUnreleased: x.Game.IsUnreleased(now));
            })
            .ToList();

        var progression = await PlayerProgressionQuery.ComputeForUserAsync(db, userId, ct);
        return new PublicShelfResponseDto(items, progression);
    }

    private static async Task<PublicProfileFriendsResponseDto> BuildPublicFriendsResponseAsync(
        AppDbContext db,
        Guid targetUserId,
        Guid? viewerId,
        bool canViewFullProfile,
        CancellationToken ct)
    {
        var friendIds = await db.Friendships
            .AsNoTracking()
            .Where(f =>
                f.Status == FriendshipStatus.Accepted &&
                (f.RequesterId == targetUserId || f.AddresseeId == targetUserId))
            .Select(f => f.RequesterId == targetUserId ? f.AddresseeId : f.RequesterId)
            .Distinct()
            .ToListAsync(ct);

        if (friendIds.Count == 0)
        {
            return new PublicProfileFriendsResponseDto(0, []);
        }

        var friendUsers = await db.Users
            .AsNoTracking()
            .Where(u => friendIds.Contains(u.Id))
            .OrderBy(u => u.DisplayName)
            .ThenBy(u => u.Id)
            .Select(u => new
            {
                u.Id,
                u.DisplayName,
                u.Username,
                u.AvatarUrl,
                u.FavoritePlatform,
                u.IsProfilePublic,
                u.IsListedInDiscover,
                u.ShowActivityToFriends
            })
            .ToListAsync(ct);

        var playingByUserId = (await db.UserGames
            .AsNoTracking()
            .Where(ug => friendIds.Contains(ug.UserId) && ug.Status == GameStatus.Playing)
            .Join(
                db.Games.AsNoTracking(),
                ug => ug.GameId,
                g => g.Id,
                (ug, g) => new { ug.UserId, g.Title, ug.UpdatedAt })
            .OrderByDescending(x => x.UpdatedAt)
            .ToListAsync(ct))
            .DistinctBy(x => x.UserId)
            .ToDictionary(x => x.UserId, x => x.Title);

        var viewerRelations = viewerId.HasValue
            ? FriendRelations.ByOtherUser(
                await db.Friendships
                    .AsNoTracking()
                    .Where(f =>
                        (f.RequesterId == viewerId.Value && friendIds.Contains(f.AddresseeId)) ||
                        (f.AddresseeId == viewerId.Value && friendIds.Contains(f.RequesterId)))
                    .Select(f => new FriendshipLink(f.Id, f.RequesterId, f.AddresseeId, f.Status))
                    .ToListAsync(ct),
                viewerId.Value)
            : [];

        var visibleUsers = friendUsers.Where(u =>
            u.Id == viewerId ||
            (u.IsProfilePublic && u.IsListedInDiscover) ||
            (viewerRelations.TryGetValue(u.Id, out var own) && own.Status == FriendshipRelationStatus.Accepted));

        var friends = visibleUsers.Select(u =>
        {
            var status = FriendshipRelationStatus.None;
            Guid? friendshipId = null;

            if (viewerId.HasValue && u.Id != viewerId.Value &&
                viewerRelations.TryGetValue(u.Id, out var rel))
            {
                status = rel.Status;
                friendshipId = rel.Id;
            }

            string? playingNowTitle = null;
            var canSeeActivity = canViewFullProfile || status == FriendshipRelationStatus.Accepted;
            if (u.Id == viewerId || (u.ShowActivityToFriends && canSeeActivity))
            {
                playingByUserId.TryGetValue(u.Id, out playingNowTitle);
            }

            return new PublicProfileFriendDto(
                u.Id,
                u.DisplayName,
                u.Username,
                u.AvatarUrl,
                u.FavoritePlatform,
                playingNowTitle,
                status,
                friendshipId);
        }).ToList();

        return new PublicProfileFriendsResponseDto(friends.Count, friends);
    }
}
