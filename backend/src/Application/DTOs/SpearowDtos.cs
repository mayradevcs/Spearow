using System.ComponentModel.DataAnnotations;
using Domain.Services;

namespace Application.DTOs;

public sealed record CatalogGameDto(
    Guid Id,
    long IgdbId,
    string Title,
    string CoverUrl,
    int ReleaseYear,
    IReadOnlyList<string> Genres,
    IReadOnlyList<string> OfficialPlatforms,
    IReadOnlyList<string> AvailableShelfPlatforms,
    int? MainStoryMinutes = null,
    int? ExplorerMinutes = null,
    int? CompletionistMinutes = null,
    string? DurationSource = null,
    DateTimeOffset? FirstReleaseDate = null,
    bool IsUnreleased = false);

public sealed record ProgressLogDto(
    Guid Id,
    int PercentageReached,
    int? MinutesPlayed,
    string? Note,
    DateOnly SessionDate);

public sealed record CompletionRecordDto(
    bool CompletedMainStory,
    bool Completed100Percent,
    int? CompletionYear);

public sealed record ShelfEntryDto(
    Guid Id,
    Guid GameId,
    string Title,
    string CoverUrl,
    int ReleaseYear,
    IReadOnlyList<string> Genres,
    string Platform,
    string Status,
    int PercentageReached,
    int TotalMinutes,
    int SessionCount,
    DateOnly? LastSessionDate,
    string? LastNote,
    CompletionRecordDto? Completion,
    IReadOnlyList<ProgressLogDto> Logs,
    string? LastCheckpointNote = null);

public sealed record LogProgressRequest(
    [Range(0, 100)] int PercentageReached,
    [Range(0, 100000)] int? MinutesPlayed,
    string? Note,
    DateOnly? SessionDate);

public sealed record CompleteGameRequest(
    bool CompletedMainStory,
    bool Completed100Percent,
    [Range(1970, 2100)] int? CompletionYear);

public sealed record DistributionItemDto(
    string Name,
    int GameCount,
    int TotalMinutes,
    int SharePct);

public sealed record DailyRhythmBarDto(
    DateOnly Date,
    string Label,
    int TotalMinutes,
    int HeightPct);

public sealed record DaySummaryDto(
    DateOnly Date,
    int TotalMinutes,
    IReadOnlyList<string> GameTitles);

public sealed record RecentSessionDto(
    Guid Id,
    Guid ShelfEntryId,
    string GameTitle,
    string Platform,
    int PercentageReached,
    int? MinutesPlayed,
    string? Note,
    DateOnly SessionDate);

public sealed record RecommendationDto(
    Guid? GameId,
    string Title,
    string? CoverUrl,
    int ReleaseYear,
    string Genre,
    string Justification,
    bool IsFromCatalog,
    IReadOnlyList<string> TopGenres);

public sealed record AnalyticsDto(
    DateOnly TodayDate,
    IReadOnlyDictionary<string, int> CountsByStatus,
    int TotalGames,
    int TotalMinutes,
    int TotalSessions,
    int AverageMinutesPerSession,
    int ActiveAverageProgressPct,
    int CompletionRatePct,
    string? DominantGenre,
    DaySummaryDto TodaySummary,
    DaySummaryDto YesterdaySummary,
    IReadOnlyList<DistributionItemDto> GenreDistribution,
    IReadOnlyList<DistributionItemDto> PlatformDistribution,
    IReadOnlyList<DailyRhythmBarDto> SessionRhythm,
    IReadOnlyList<RecentSessionDto> RecentSessions,
    RecommendationDto? Recommendation);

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
    string AvatarColor,
    bool IsPublicProfile,
    string? FavoriteGenre,
    string? AvatarUrl = null,
    string? GamerTitle = null,
    string BannerStyle = "ambient",
    DateTimeOffset? CreatedAt = null,
    DateTimeOffset? LastLoginAt = null,
    PlayerArchetypeSummary? Archetypes = null,
    ProfileFavoritesDto? Favorites = null,
    IReadOnlyList<string>? OwnedPlatforms = null,
    IReadOnlyList<TimelineYearSummaryDto>? TimelineByYear = null);

public sealed record UpdateProfileRequest(
    [Required, MaxLength(60)] string DisplayName,
    [MaxLength(280)] string? Bio,
    [MaxLength(40)] string? FavoritePlatform,
    [Required] string AvatarColor,
    string? AvatarUrl = null,
    bool? IsPublicProfile = null,
    [MaxLength(36)] string? GamerTitle = null,
    [MaxLength(24)] string? BannerStyle = null,
    IReadOnlyList<string>? OwnedPlatforms = null);

public sealed record UpdateProfileShowcaseRequest(
    Guid? FavoriteGameId,
    [MaxLength(160)] string? FavoriteFranchiseSlug,
    [MaxLength(160)] string? FavoriteFranchiseName,
    Guid? GuiltyPleasureGameId);

public sealed record FriendActivityDto(
    Guid Id,
    string DisplayName,
    string Username,
    string AvatarColor,
    bool IsFriend,
    string CurrentGameTitle,
    string? CurrentGameGenre,
    int? CurrentGameProgressPct,
    int TodayMinutes,
    string LastActivityText);

public sealed record RegisterRequest(
    [Required] string DisplayName,
    [Required] string Username,
    [Required, EmailAddress] string Email,
    [Required, MinLength(8)] string Password);

public sealed record LoginRequest(
    [Required, EmailAddress] string Email,
    [Required] string Password);

public sealed record ConfirmEmailRequest([Required] string Token);

public sealed record AuthTokenResponse(
    string AccessToken,
    Guid PlayerId,
    string DisplayName,
    string Username,
    string AvatarColor,
    string? AvatarUrl = null);
