using Api.Features.Staff;
using Api.Features.Shelf;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Domain.Services;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Profile;

public static partial class ProfileEndpoints
{
    private sealed record ProfileAggregates(
        string? DominantGenre,
        PlayerArchetypeSummary Archetypes,
        ProfileFavoritesDto Favorites,
        IReadOnlyList<TimelineYearSummaryDto> TimelineByYear,
        int TotalGamesCount,
        DateTimeOffset? LastSessionAtUtc);

    internal static async Task<PlayerProfileDto> BuildProfileDtoAsync(
        AppDbContext db,
        User player,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var agg = await ComputeProfileAggregatesAsync(db, player, includeTimeline: true, timeProvider, ct);
        var friendsCount = await CountAcceptedFriendsAsync(db, player.Id, ct);
        var now = timeProvider.GetUtcNow();
        var current = await Restrictions.CurrentAsync(db, player.Id, now, ct);
        var warnings = await db.Sanctions.AsNoTracking()
            .Where(s => s.UserId == player.Id && s.Kind == SanctionKind.Warning && s.SeenAtUtc == null)
            .OrderBy(s => s.CreatedAtUtc)
            .Select(s => new WarningDto(s.Id, s.Reason, s.CreatedAtUtc))
            .ToListAsync(ct);

        return new PlayerProfileDto(
            player.Id,
            player.DisplayName,
            player.Username,
            player.Email,
            player.EmailConfirmed,
            player.Bio,
            player.FavoritePlatform,
            player.IsProfilePublic,
            agg.DominantGenre,
            player.CreatedAtUtc.ToUniversalTime(),
            player.AvatarUrl,
            player.BannerStyle,
            player.UpdatedAtUtc?.ToUniversalTime(),
            player.LastLoginAtUtc?.ToUniversalTime(),
            player.OnboardingCompletedAtUtc?.ToUniversalTime(),
            agg.TotalGamesCount,
            agg.LastSessionAtUtc,
            agg.Archetypes,
            agg.Favorites,
            player.OwnedPlatforms,
            agg.TimelineByYear,
            friendsCount,
            player.IsListedInDiscover,
            player.ShowActivityToFriends,
            player.AllowFriendRequests,
            player.FriendListVisibility,
            player.UsernameChangeAvailableAtUtc?.ToUniversalTime(),
            current is null ? player.Role.ToString() : nameof(UserRole.Player),
            current?.Kind == SanctionKind.Silence ? current.EndsAtUtc : null,
            warnings,
            current is null && await StaffAccess.MissingTwoFactorAsync(db, player.Id, player.Role, ct),
            NotifyReactions: player.NotifyReactions);
    }

    private static async Task<PublicProfileDto> BuildPublicProfileDtoAsync(
        AppDbContext db,
        User player,
        ViewerFriendshipRelation relation,
        Guid? viewerId,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var agg = await ComputeProfileAggregatesAsync(
            db,
            player,
            includeTimeline: relation.CanViewFullProfile,
            timeProvider,
            ct);
        var progression = await PlayerProgressionQuery.ComputeForUserAsync(db, player.Id, ct);
        var playingNow = await ResolvePlayingNowAsync(db, player.Id, timeProvider, ct);
        var friendsCount = await CountAcceptedFriendsAsync(db, player.Id, ct);
        var telemetrySummary = await ProfileTelemetryQuery.ComputeForUserAsync(db, player.Id, timeProvider, ct);
        var isActivityHidden = !player.ShowActivityToFriends && viewerId != player.Id;
        var canSeeActivity = relation.CanViewFullProfile && !isActivityHidden;

        return new PublicProfileDto(
            player.Id,
            player.DisplayName,
            player.Username,
            player.Bio,
            player.FavoritePlatform,
            agg.DominantGenre,
            player.AvatarUrl,
            player.BannerStyle,
            player.CreatedAtUtc.ToUniversalTime(),
            agg.TotalGamesCount,
            isActivityHidden ? null : agg.LastSessionAtUtc,
            agg.Archetypes,
            agg.Favorites,
            player.OwnedPlatforms,
            canSeeActivity ? agg.TimelineByYear : null,
            progression,
            isActivityHidden ? null : playingNow,
            relation.FriendshipStatus,
            relation.FriendshipId,
            relation.CanViewFullProfile,
            friendsCount,
            canSeeActivity ? telemetrySummary : null,
            isActivityHidden,
            player.AllowFriendRequests,
            ProfileVisibility.CanViewFriends(
                player.FriendListVisibility,
                viewerId == player.Id,
                player.IsProfilePublic,
                relation.CanViewFullProfile),
            player.FriendListVisibility == FriendListVisibility.Nobody && viewerId != player.Id,
            FavoritePlatformCompletedCount: await CountCompletedOnPlatformAsync(db, player, ct),
            SilencedUntilUtc: await Restrictions.SilencedUntilAsync(db, player.Id, timeProvider.GetUtcNow(), ct),
            CanBeReported: player.Role != UserRole.Owner);
    }

    private static async Task<PublicProfileDto> BuildPrivateProfileDtoAsync(
        AppDbContext db,
        User player,
        ViewerFriendshipRelation relation,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var totalGamesCount = await db.UserGames
            .AsNoTracking()
            .CountAsync(ug => ug.UserId == player.Id, ct);
        var lastSessionAtUtc = player.ShowActivityToFriends
            ? await db.GameSessions
                .AsNoTracking()
                .Where(s => s.UserId == player.Id)
                .MaxAsync(s => (DateTimeOffset?)s.PlayedAt, ct)
            : null;

        return new PublicProfileDto(
            player.Id,
            player.DisplayName,
            player.Username,
            player.Bio,
            player.FavoritePlatform,
            FavoriteGenre: null,
            player.AvatarUrl,
            player.BannerStyle,
            player.CreatedAtUtc.ToUniversalTime(),
            totalGamesCount,
            lastSessionAtUtc?.ToUniversalTime(),
            OwnedPlatforms: player.OwnedPlatforms,
            FriendshipStatus: relation.FriendshipStatus,
            FriendshipId: relation.FriendshipId,
            FriendsCount: await CountAcceptedFriendsAsync(db, player.Id, ct),
            AcceptsFriendRequests: player.AllowFriendRequests,
            IsPrivate: true,
            FavoritePlatformCompletedCount: await CountCompletedOnPlatformAsync(db, player, ct),
            SilencedUntilUtc: await Restrictions.SilencedUntilAsync(db, player.Id, timeProvider.GetUtcNow(), ct),
            CanBeReported: player.Role != UserRole.Owner);
    }

    private static async Task<int> CountCompletedOnPlatformAsync(
        AppDbContext db,
        User player,
        CancellationToken ct)
    {
        var platform = player.FavoritePlatform?.Trim();
        if (string.IsNullOrEmpty(platform))
        {
            return 0;
        }

        return await db.CampaignRuns
            .AsNoTracking()
            .Where(r => r.Status == GameStatus.Completed && r.Platform == platform)
            .Join(
                db.UserGames.AsNoTracking().Where(ug => ug.UserId == player.Id),
                r => r.UserGameId,
                ug => ug.Id,
                (r, ug) => r.Id)
            .CountAsync(ct);
    }

    private static Task<int> CountAcceptedFriendsAsync(
        AppDbContext db,
        Guid userId,
        CancellationToken ct) =>
        db.Friendships
            .AsNoTracking()
            .CountAsync(
                f => f.Status == FriendshipStatus.Accepted &&
                     (f.RequesterId == userId || f.AddresseeId == userId),
                ct);

    private static async Task<ProfileAggregates> ComputeProfileAggregatesAsync(
        AppDbContext db,
        User player,
        bool includeTimeline,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var totalGamesCount = await db.UserGames
            .AsNoTracking()
            .CountAsync(ug => ug.UserId == player.Id, ct);

        var rawLastSession = await db.GameSessions
            .AsNoTracking()
            .Where(s => s.UserId == player.Id)
            .MaxAsync(s => (DateTimeOffset?)s.PlayedAt, ct);

        var lastSessionAtUtc = rawLastSession?.ToUniversalTime();
        var dominantGenre = await ResolveDominantGenreAsync(db, player.Id, timeProvider, ct);
        var archetypes = await PlayerArchetypeQuery.ComputeForUserAsync(db, player.Id, timeProvider, ct);
        var favorites = await ResolveFavoritesAsync(db, player, ct);
        var timelineByYear = includeTimeline
            ? await ResolveTimelineByYearAsync(db, player.Id, ct)
            : [];

        return new ProfileAggregates(
            dominantGenre,
            archetypes,
            favorites,
            timelineByYear,
            totalGamesCount,
            lastSessionAtUtc);
    }

    private static async Task<ProfileFavoritesDto> ResolveFavoritesAsync(
        AppDbContext db,
        User player,
        CancellationToken ct)
    {
        var gameIds = new List<Guid>(2);
        if (player.FavoriteGameId.HasValue) gameIds.Add(player.FavoriteGameId.Value);
        if (player.GuiltyPleasureGameId.HasValue) gameIds.Add(player.GuiltyPleasureGameId.Value);
        gameIds = [.. gameIds.Distinct()];

        var gamesById = gameIds.Count == 0
            ? []
            : await db.Games
                .AsNoTracking()
                .Where(g => gameIds.Contains(g.Id))
                .Select(g => new FavoriteGameSummaryDto(
                    g.Id,
                    g.Title,
                    string.IsNullOrWhiteSpace(g.CoverUrl) ? null : g.CoverUrl,
                    g.BannerUrl))
                .ToDictionaryAsync(g => g.Id, ct);

        var favoriteGame = player.FavoriteGameId.HasValue
            ? gamesById.GetValueOrDefault(player.FavoriteGameId.Value)
            : null;
        var guiltyPleasure = player.GuiltyPleasureGameId.HasValue
            ? gamesById.GetValueOrDefault(player.GuiltyPleasureGameId.Value)
            : null;

        FavoriteFranchiseSummaryDto? favoriteFranchise = null;
        if (!string.IsNullOrWhiteSpace(player.FavoriteFranchiseSlug) &&
            !string.IsNullOrWhiteSpace(player.FavoriteFranchiseName))
        {
            var franchiseCover = await db.Games
                .AsNoTracking()
                .Where(g => g.FranchiseSlug == player.FavoriteFranchiseSlug && g.CoverUrl != "")
                .Select(g => g.CoverUrl)
                .FirstOrDefaultAsync(ct);

            favoriteFranchise = new FavoriteFranchiseSummaryDto(
                player.FavoriteFranchiseSlug,
                player.FavoriteFranchiseName,
                string.IsNullOrWhiteSpace(franchiseCover) ? null : franchiseCover);
        }

        return new ProfileFavoritesDto(favoriteGame, favoriteFranchise, guiltyPleasure);
    }
}
