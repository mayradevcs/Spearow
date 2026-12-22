using Application.DTOs;
using Domain.Entities;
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
        var agg = await ComputeProfileAggregatesAsync(db, player, timeProvider, ct);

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
            player.GamerTitle,
            player.BannerStyle,
            player.UpdatedAtUtc?.ToUniversalTime(),
            player.LastLoginAtUtc?.ToUniversalTime(),
            player.OnboardingCompletedAtUtc?.ToUniversalTime(),
            agg.TotalGamesCount,
            agg.LastSessionAtUtc,
            agg.Archetypes,
            agg.Favorites,
            player.OwnedPlatforms,
            agg.TimelineByYear);
    }

    private static async Task<PublicProfileDto> BuildPublicProfileDtoAsync(
        AppDbContext db,
        User player,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var agg = await ComputeProfileAggregatesAsync(db, player, timeProvider, ct);

        return new PublicProfileDto(
            player.Id,
            player.DisplayName,
            player.Username,
            player.Bio,
            player.FavoritePlatform,
            agg.DominantGenre,
            player.AvatarUrl,
            player.GamerTitle,
            player.BannerStyle,
            player.CreatedAtUtc.ToUniversalTime(),
            agg.TotalGamesCount,
            agg.LastSessionAtUtc,
            agg.Archetypes,
            agg.Favorites,
            player.OwnedPlatforms,
            agg.TimelineByYear);
    }

    private static async Task<ProfileAggregates> ComputeProfileAggregatesAsync(
        AppDbContext db,
        User player,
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
        var timelineByYear = await ResolveTimelineByYearAsync(db, player.Id, ct);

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

        var gamesById = gameIds.Count == 0
            ? new Dictionary<Guid, FavoriteGameSummaryDto>()
            : await db.Games
                .AsNoTracking()
                .Where(g => gameIds.Contains(g.Id))
                .Select(g => new FavoriteGameSummaryDto(
                    g.Id,
                    g.Title,
                    string.IsNullOrWhiteSpace(g.CoverUrl) ? null : g.CoverUrl))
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
