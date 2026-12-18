using System.Security.Claims;
using Application.Analytics;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Profile;

public static class ProfileEndpoints
{
    public static void MapEndpoints(IEndpointRouteBuilder group)
    {
        group.MapGet("/profile", GetAsync)
            .RequireRateLimiting("api-read");

        group.MapPut("/profile", UpdateAsync)
            .RequireRateLimiting("api-write");

        group.MapPut("/profile/showcase", UpdateShowcaseAsync)
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<Ok<PlayerProfileDto>, NotFound>> GetAsync(
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = GetUserId(user);
        var player = await db.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == userId, ct);

        if (player is null)
        {
            return TypedResults.NotFound();
        }

        return TypedResults.Ok(await BuildProfileDtoAsync(db, player, timeProvider, ct));
    }

    public static async Task<Results<Ok<PlayerProfileDto>, BadRequest<string>, NotFound>> UpdateAsync(
        UpdateProfileRequest request,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = GetUserId(user);
        var player = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (player is null)
        {
            return TypedResults.NotFound();
        }

        if (!Enum.TryParse<AvatarColor>(request.AvatarColor, true, out var color))
        {
            color = AvatarColor.Violet;
        }

        try
        {
            player.UpdateProfile(
                request.DisplayName,
                request.Bio,
                request.FavoritePlatform,
                color,
                request.AvatarUrl,
                request.IsPublicProfile,
                request.GamerTitle,
                request.BannerStyle,
                request.OwnedPlatforms);
            await db.SaveChangesAsync(ct);
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }

        return TypedResults.Ok(await BuildProfileDtoAsync(db, player, timeProvider, ct));
    }

    public static async Task<Results<Ok<PlayerProfileDto>, BadRequest<string>, NotFound>> UpdateShowcaseAsync(
        UpdateProfileShowcaseRequest request,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = GetUserId(user);
        var player = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (player is null)
        {
            return TypedResults.NotFound();
        }

        if (request.FavoriteGameId.HasValue)
        {
            var exists = await db.Games
                .AsNoTracking()
                .AnyAsync(g => g.Id == request.FavoriteGameId.Value, ct);
            if (!exists)
            {
                return TypedResults.BadRequest("Jogo favorito não encontrado no catálogo.");
            }
        }

        if (request.GuiltyPleasureGameId.HasValue)
        {
            var exists = await db.Games
                .AsNoTracking()
                .AnyAsync(g => g.Id == request.GuiltyPleasureGameId.Value, ct);
            if (!exists)
            {
                return TypedResults.BadRequest("Guilty pleasure não encontrado no catálogo.");
            }
        }

        player.UpdateShowcase(
            request.FavoriteGameId,
            request.FavoriteFranchiseSlug,
            request.FavoriteFranchiseName,
            request.GuiltyPleasureGameId);
        await db.SaveChangesAsync(ct);

        return TypedResults.Ok(await BuildProfileDtoAsync(db, player, timeProvider, ct));
    }

    private static async Task<PlayerProfileDto> BuildProfileDtoAsync(
        AppDbContext db,
        User player,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var dominantGenre = await ResolveDominantGenreAsync(db, player.Id, timeProvider, ct);
        var archetypes = await PlayerArchetypeQuery.ComputeForUserAsync(db, player.Id, timeProvider, ct);
        var favorites = await ResolveFavoritesAsync(db, player, ct);
        var timelineByYear = await ResolveTimelineByYearAsync(db, player.Id, ct);

        return new PlayerProfileDto(
            player.Id,
            player.DisplayName,
            player.Username,
            player.Email,
            player.EmailConfirmed,
            player.Bio,
            player.FavoritePlatform,
            player.AvatarColor.ToString().ToLowerInvariant(),
            player.IsPublicProfile,
            dominantGenre,
            player.AvatarUrl,
            player.GamerTitle,
            player.BannerStyle,
            player.CreatedAt,
            player.LastLoginAt,
            archetypes,
            favorites,
            player.OwnedPlatforms,
            timelineByYear);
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

    private static async Task<IReadOnlyList<TimelineYearSummaryDto>> ResolveTimelineByYearAsync(
        AppDbContext db,
        Guid userId,
        CancellationToken ct)
    {
        var completedRuns = await db.CampaignRuns
            .AsNoTracking()
            .Where(r => r.Status == GameStatus.Completed && r.CompletedYear != null)
            .Join(
                db.UserGames.AsNoTracking().Where(ug => ug.UserId == userId),
                r => r.UserGameId,
                ug => ug.Id,
                (r, ug) => new { r.CompletedYear, r.Platform, ug.GameId })
            .Join(
                db.Games.AsNoTracking(),
                x => x.GameId,
                g => g.Id,
                (x, g) => new
                {
                    Year = x.CompletedYear!.Value,
                    x.Platform,
                    g.Id,
                    g.Title,
                    CoverUrl = string.IsNullOrWhiteSpace(g.CoverUrl) ? null : g.CoverUrl,
                    g.Genres
                })
            .ToListAsync(ct);

        if (completedRuns.Count == 0)
        {
            return [];
        }

        return completedRuns
            .GroupBy(r => r.Year)
            .OrderBy(group => group.Key)
            .Select(group =>
            {
                var dominantPlatform = group
                    .Where(r => !string.IsNullOrWhiteSpace(r.Platform))
                    .GroupBy(r => r.Platform.Trim(), StringComparer.OrdinalIgnoreCase)
                    .OrderByDescending(pg => pg.Count())
                    .ThenBy(pg => pg.Key, StringComparer.OrdinalIgnoreCase)
                    .Select(pg => pg.Key)
                    .FirstOrDefault();

                var dominantGenre = group
                    .SelectMany(r => r.Genres ?? [])
                    .Where(genre => !string.IsNullOrWhiteSpace(genre))
                    .GroupBy(genre => genre.Trim(), StringComparer.OrdinalIgnoreCase)
                    .OrderByDescending(gg => gg.Count())
                    .ThenBy(gg => gg.Key, StringComparer.OrdinalIgnoreCase)
                    .Select(gg => gg.Key)
                    .FirstOrDefault();

                var games = group
                    .GroupBy(r => r.Id)
                    .Select(gg => gg.First())
                    .Select(g => new TimelineYearGameDto(g.Id, g.Title, g.CoverUrl))
                    .Take(18)
                    .ToList();

                return new TimelineYearSummaryDto(
                    Year: group.Key,
                    CompletedCount: group.Count(),
                    DominantPlatform: dominantPlatform,
                    DominantGenre: dominantGenre,
                    Games: games);
            })
            .ToList();
    }

    private static async Task<string?> ResolveDominantGenreAsync(
        AppDbContext db,
        Guid userId,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var entries = await db.UserGameEntries
            .AsNoTracking()
            .Include(e => e.Game)
            .Include(e => e.Logs)
            .Where(e => e.UserId == userId)
            .ToListAsync(ct);

        if (entries.Count > 0)
        {
            var analytics = AnalyticsCalculator.Compute(entries, [], timeProvider);
            if (!string.IsNullOrWhiteSpace(analytics.DominantGenre))
            {
                return analytics.DominantGenre;
            }
        }

        var userGameGenres = await db.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == userId)
            .Join(
                db.Games.AsNoTracking(),
                ug => ug.GameId,
                g => g.Id,
                (_, g) => g.Genres)
            .ToListAsync(ct);

        return userGameGenres
            .SelectMany(genres => genres)
            .Where(genre => !string.IsNullOrWhiteSpace(genre))
            .GroupBy(genre => genre, StringComparer.OrdinalIgnoreCase)
            .OrderByDescending(group => group.Count())
            .Select(group => group.Key)
            .FirstOrDefault();
    }

    private static Guid GetUserId(ClaimsPrincipal user)
    {
        var raw = user.FindFirstValue(ClaimTypes.NameIdentifier);
        return Guid.TryParse(raw, out var id) ? id : throw new UnauthorizedAccessException();
    }
}
