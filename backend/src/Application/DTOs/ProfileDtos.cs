using System.ComponentModel.DataAnnotations;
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
    IReadOnlyList<TimelineYearSummaryDto>? TimelineByYear = null);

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
    IReadOnlyList<TimelineYearSummaryDto>? TimelineByYear = null);

public sealed record UpdateProfileRequest(
    [Required, MaxLength(60)] string DisplayName,
    [MaxLength(280)] string? Bio,
    [MaxLength(40)] string? FavoritePlatform,
    string? AvatarUrl = null,
    bool? IsProfilePublic = null,
    [MaxLength(36)] string? GamerTitle = null,
    [MaxLength(24)] string? BannerStyle = null,
    IReadOnlyList<string>? OwnedPlatforms = null);

public sealed record UpdateProfileShowcaseRequest(
    Guid? FavoriteGameId,
    [MaxLength(160)] string? FavoriteFranchiseSlug,
    [MaxLength(160)] string? FavoriteFranchiseName,
    Guid? GuiltyPleasureGameId);
