using System.Security.Claims;
using Application.Analytics;
using Application.DTOs;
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

        var dominantGenre = await ResolveDominantGenreAsync(db, userId, timeProvider, ct);

        return TypedResults.Ok(new PlayerProfileDto(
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
            player.LastLoginAt));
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
                request.BannerStyle);
            await db.SaveChangesAsync(ct);
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }

        var dominantGenre = await ResolveDominantGenreAsync(db, userId, timeProvider, ct);

        return TypedResults.Ok(new PlayerProfileDto(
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
            player.LastLoginAt));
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
