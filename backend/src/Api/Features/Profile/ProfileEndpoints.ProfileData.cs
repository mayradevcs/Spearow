using Api.Features.Staff;
using Api.Features.Friends;
using Api.Features.Games;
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
            // Punida, a pessoa não vê o painel: o cargo fica suspenso.
            current is null ? player.Role.ToString() : nameof(UserRole.Player),
            current?.Kind == SanctionKind.Silence ? current.EndsAtUtc : null,
            warnings,
            current is null && await StaffAccess.MissingTwoFactorAsync(db, player.Id, player.Role, ct));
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
        // Só o próprio jogador enxerga a atividade quando ela está escondida.
        var isActivityHidden = !player.ShowActivityToFriends && viewerId != player.Id;
        // Perfil público mostra a vitrine e o "jogando agora"; sessões, linha do tempo e telemetria são de amigos.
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

    /// <summary>Perfil privado para quem não é amigo: só o que aparece no cabeçalho.</summary>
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

                // Com uma única run, sessões antigas sem vínculo de run também contam.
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

    /// <summary>
    /// A parte pública da estante: só a fila. Sessões e runs não são lidas; o que não está listado
    /// aqui não sai para quem não é amigo.
    /// </summary>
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

        // Quem não quer aparecer só é listado para si mesmo e para os próprios amigos.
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
            // Quem vê a lista sem ser amigo do dono só enxerga a atividade dos próprios amigos.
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

    private static async Task<PublicPlayingNowDto?> ResolvePlayingNowAsync(
        AppDbContext db,
        Guid userId,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var playingEntries = await db.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == userId && ug.Status == GameStatus.Playing)
            .Join(
                db.Games.AsNoTracking(),
                ug => ug.GameId,
                g => g.Id,
                (ug, g) => new
                {
                    ug.GameId,
                    g.Title,
                    CoverUrl = string.IsNullOrWhiteSpace(g.CoverUrl) ? null : g.CoverUrl,
                    ug.Platform,
                    ug.PlayedPlatform,
                    ug.UpdatedAt
                })
            .ToListAsync(ct);

        if (playingEntries.Count == 0)
        {
            return null;
        }

        var playingGameIds = playingEntries.Select(e => e.GameId).Distinct().ToList();
        var sessionStats = await db.GameSessions
            .AsNoTracking()
            .Where(s => s.UserId == userId && playingGameIds.Contains(s.GameId))
            .GroupBy(s => s.GameId)
            .Select(g => new
            {
                GameId = g.Key,
                Count = g.Count(),
                LastPlayedAt = (DateTimeOffset?)g.Max(s => s.PlayedAt)
            })
            .ToDictionaryAsync(x => x.GameId, ct);

        var cutoff = timeProvider.GetUtcNow().AddDays(-14);

        var latest = playingEntries
            .Select(entry =>
            {
                sessionStats.TryGetValue(entry.GameId, out var stat);
                var lastActivity = stat?.LastPlayedAt is not null && stat.LastPlayedAt > entry.UpdatedAt
                    ? stat.LastPlayedAt.Value
                    : entry.UpdatedAt;
                return new { entry, stat, lastActivity };
            })
            .Where(x => x.lastActivity >= cutoff)
            .OrderByDescending(x => x.lastActivity)
            .FirstOrDefault();

        if (latest is null)
        {
            return null;
        }

        var normalizedPlatform = PlatformNormalizer.NormalizeUserPlatformOrDefault(
            latest.entry.PlayedPlatform ?? latest.entry.Platform);

        return new PublicPlayingNowDto(
            latest.entry.GameId,
            latest.entry.Title,
            latest.entry.CoverUrl,
            normalizedPlatform,
            latest.stat?.Count ?? 0,
            latest.lastActivity.ToUniversalTime());
    }

    private static async Task<ProfileSessionsResponseDto> BuildProfileSessionsResponseAsync(
        AppDbContext db,
        Guid userId,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var today = ProductCalendar.DayOf(timeProvider.GetUtcNow());

        var userGamesByGameId = (await db.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == userId)
            .Select(ug => new
            {
                ug.Id,
                ug.GameId,
                ug.Platform,
                ug.PlayedPlatform
            })
            .ToListAsync(ct))
            .DistinctBy(x => x.GameId)
            .ToDictionary(x => x.GameId);

        var dlcs = await db.Dlcs.AsNoTracking()
            .Where(d => db.GameSessions.Any(s => s.UserId == userId && s.DlcId == d.Id))
            .Select(d => new { d.Id, d.Name, d.CoverUrl })
            .ToDictionaryAsync(d => d.Id, ct);

        var rawSessions = await db.GameSessions
            .AsNoTracking()
            .Where(s => s.UserId == userId)
            .Join(
                db.Games.AsNoTracking(),
                s => s.GameId,
                g => g.Id,
                (s, g) => new
                {
                    s.Id,
                    s.GameId,
                    g.Title,
                    CoverUrl = string.IsNullOrWhiteSpace(g.CoverUrl) ? null : g.CoverUrl,
                    s.DurationMinutes,
                    s.CheckpointNote,
                    s.PlayedAt,
                    s.DlcId
                })
            .ToListAsync(ct);

        var items = rawSessions
            .OrderByDescending(s => s.PlayedAt)
            .ThenByDescending(s => s.Id)
            .Select(s =>
            {
                userGamesByGameId.TryGetValue(s.GameId, out var ug);
                var platform = PlatformNormalizer.NormalizeUserPlatformOrDefault(ug?.PlayedPlatform ?? ug?.Platform);

                var dlc = s.DlcId is { } dlcId ? dlcs.GetValueOrDefault(dlcId) : null;

                return new ProfileSessionTimelineItemDto(
                    s.Id,
                    ug?.Id ?? s.GameId,
                    s.GameId,
                    s.Title,
                    s.CoverUrl,
                    platform,
                    s.DurationMinutes,
                    s.CheckpointNote,
                    ProductCalendar.DayOf(s.PlayedAt),
                    s.PlayedAt.ToUniversalTime(),
                    dlc?.Name,
                    dlc?.CoverUrl);
            })
            .ToList();

        return new ProfileSessionsResponseDto(
            today,
            items.Count,
            items.Sum(i => i.MinutesPlayed ?? 0),
            items);
    }

    private static async Task<ProfileFavoritesDto> ResolveFavoritesAsync(
        AppDbContext db,
        User player,
        CancellationToken ct)
    {
        var gameIds = new List<Guid>(2);
        if (player.FavoriteGameId.HasValue) gameIds.Add(player.FavoriteGameId.Value);
        if (player.GuiltyPleasureGameId.HasValue) gameIds.Add(player.GuiltyPleasureGameId.Value);
        gameIds = gameIds.Distinct().ToList();

        var gamesById = gameIds.Count == 0
            ? new Dictionary<Guid, FavoriteGameSummaryDto>()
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
