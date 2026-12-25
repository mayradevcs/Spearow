using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using Domain.Enums;
using Domain.Services;

namespace Application.DTOs;

public sealed record FavoriteGameSummaryDto(
    Guid Id,
    string Title,
    string? CoverUrl);

public sealed record FavoriteFranchiseSummaryDto(
    string Slug,
    string Name,
    string? CoverUrl);

public sealed record ProfileFavoritesDto(
    FavoriteGameSummaryDto? FavoriteGame,
    FavoriteFranchiseSummaryDto? FavoriteFranchise,
    FavoriteGameSummaryDto? GuiltyPleasure);

public sealed record TimelineYearGameDto(
    Guid Id,
    string Title,
    string? CoverUrl);

public sealed record TimelineYearSummaryDto(
    int Year,
    int CompletedCount,
    string? DominantPlatform,
    string? DominantGenre,
    IReadOnlyList<TimelineYearGameDto> Games);

public sealed record PlayerProfileDto(
    Guid Id,
    string DisplayName,
    string Username,
    string Email,
    bool EmailConfirmed,
    string? Bio,
    string? FavoritePlatform,
    bool IsProfilePublic,
    string? FavoriteGenre,
    DateTimeOffset CreatedAtUtc,
    string? AvatarUrl = null,
    string? GamerTitle = null,
    string BannerStyle = "ambient",
    DateTimeOffset? UpdatedAtUtc = null,
    DateTimeOffset? LastLoginAtUtc = null,
    DateTimeOffset? OnboardingCompletedAtUtc = null,
    int TotalGamesCount = 0,
    DateTimeOffset? LastSessionAtUtc = null,
    PlayerArchetypeSummary? Archetypes = null,
    ProfileFavoritesDto? Favorites = null,
    IReadOnlyList<string>? OwnedPlatforms = null,
    IReadOnlyList<TimelineYearSummaryDto>? TimelineByYear = null,
    int FriendsCount = 0,
    bool IsListedInDiscover = true,
    bool ShowActivityToFriends = true,
    bool AllowFriendRequests = true,
    FriendListVisibility FriendListVisibility = FriendListVisibility.Friends,
    DateTimeOffset? UsernameChangeAvailableAtUtc = null);

public sealed record TelemetryRankingItemDto(
    string Name,
    int SharePct,
    int Count);

public sealed record TelemetryFavoriteGenreDto(
    string Name,
    int SharePct,
    int Count);

public sealed record TelemetryMostReplayedDto(
    string Name,
    int CampaignsCount);

public sealed record PublicTelemetrySummaryDto(
    int TotalSessions,
    int PlayingCount,
    int PlayedThisWeekCount,
    int WantToPlayCount,
    int CompletedCount,
    int ReplayedCount,
    int AbandonedOrPausedCount,
    TelemetryFavoriteGenreDto? FavoriteGenre,
    TelemetryMostReplayedDto? MostReplayedFranchise,
    int PlatformsCount,
    IReadOnlyList<TelemetryRankingItemDto> Genres,
    IReadOnlyList<TelemetryRankingItemDto> Platforms);

public sealed record PublicProfileFriendDto(
    Guid Id,
    string DisplayName,
    string Username,
    string? AvatarUrl,
    string? FavoritePlatform,
    string? PlayingNowTitle,
    string FriendshipStatus,
    Guid? FriendshipId);

public sealed record PublicProfileFriendsResponseDto(
    int TotalFriends,
    IReadOnlyList<PublicProfileFriendDto> Friends);

/// <summary>Item enxuto da estante de amigos para jogos em andamento ou pausados.</summary>
public sealed record PublicShelfActiveGameDto(
    Guid GameId,
    Guid? UserGameId,
    string Title,
    string? CoverUrl,
    GameStatus Status,
    string? LastCheckpointNote,
    DateTimeOffset? LastSessionDate,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? TotalMinutes,
    string Platform,
    int RunNumber,
    bool IsReplay);

/// <summary>
/// <c>Items</c> mistura <see cref="PublicShelfActiveGameDto"/> (jogando/pausado) com o item completo
/// da estante (demais status).
/// </summary>
public sealed record PublicShelfResponseDto(
    IReadOnlyList<object> Items,
    PlayerProgressionSummary Progression);

public sealed record PublicPlayingNowDto(
    Guid GameId,
    string Title,
    string? CoverUrl,
    string Platform,
    int SessionCount,
    DateTimeOffset? LastActivityAtUtc);

public sealed record ProfileSessionTimelineItemDto(
    Guid Id,
    Guid ShelfEntryId,
    Guid GameId,
    string GameTitle,
    string? GameCoverUrl,
    string Platform,
    int? MinutesPlayed,
    string? Note,
    DateOnly SessionDate,
    DateTimeOffset PlayedAtUtc);

public sealed record ProfileSessionsResponseDto(
    DateOnly TodayDate,
    int TotalSessions,
    int TotalMinutes,
    IReadOnlyList<ProfileSessionTimelineItemDto> Sessions);

public sealed record PublicProfileDto(
    Guid Id,
    string DisplayName,
    string Username,
    string? Bio,
    string? FavoritePlatform,
    string? FavoriteGenre,
    string? AvatarUrl,
    string? GamerTitle,
    string BannerStyle,
    DateTimeOffset CreatedAtUtc,
    int TotalGamesCount,
    DateTimeOffset? LastSessionAtUtc,
    PlayerArchetypeSummary? Archetypes = null,
    ProfileFavoritesDto? Favorites = null,
    IReadOnlyList<string>? OwnedPlatforms = null,
    IReadOnlyList<TimelineYearSummaryDto>? TimelineByYear = null,
    PlayerProgressionSummary? Progression = null,
    PublicPlayingNowDto? PlayingNow = null,
    string FriendshipStatus = FriendshipRelationStatus.None,
    Guid? FriendshipId = null,
    bool CanViewFullProfile = false,
    int FriendsCount = 0,
    PublicTelemetrySummaryDto? TelemetrySummary = null,
    bool IsActivityHidden = false,
    bool AcceptsFriendRequests = true,
    bool CanViewFriends = false,
    bool IsFriendListHidden = false);

public sealed record UpdateProfileRequest(
    [Required, MaxLength(60)] string DisplayName,
    [MaxLength(280)] string? Bio,
    [MaxLength(40)] string? FavoritePlatform,
    string? AvatarUrl = null,
    [MaxLength(36)] string? GamerTitle = null,
    [MaxLength(24)] string? BannerStyle = null,
    IReadOnlyList<string>? OwnedPlatforms = null);

public sealed record UpdateProfileShowcaseRequest(
    Guid? FavoriteGameId,
    [MaxLength(160)] string? FavoriteFranchiseSlug,
    [MaxLength(160)] string? FavoriteFranchiseName,
    Guid? GuiltyPleasureGameId);
