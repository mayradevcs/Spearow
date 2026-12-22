using System.Security.Claims;
using Application.DTOs;
using Domain.Entities;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Profile;

public static partial class ProfileEndpoints
{
    public static void MapPublicEndpoints(IEndpointRouteBuilder publicGroup)
    {
        publicGroup.MapGet("/profiles/{username}", GetPublicByUsernameAsync)
            .RequireRateLimiting("api-read");
    }

    public static void MapEndpoints(IEndpointRouteBuilder group)
    {
        group.MapGet("/profile", GetAsync)
            .RequireRateLimiting("api-read");

        group.MapPut("/profile", UpdateAsync)
            .RequireRateLimiting("api-write");

        group.MapPut("/profile/showcase", UpdateShowcaseAsync)
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<Ok<PublicProfileDto>, NotFound>> GetPublicByUsernameAsync(
        string username,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var normalized = User.NormalizeUsername(username);
        if (string.IsNullOrWhiteSpace(normalized))
        {
            return TypedResults.NotFound();
        }

        var player = await db.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.NormalizedUsername == normalized, ct);

        if (player is null || !player.IsProfilePublic)
        {
            return TypedResults.NotFound();
        }

        return TypedResults.Ok(await BuildPublicProfileDtoAsync(db, player, timeProvider, ct));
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

        try
        {
            player.UpdateProfile(
                request.DisplayName,
                request.Bio,
                request.FavoritePlatform,
                request.AvatarUrl,
                request.IsProfilePublic,
                request.GamerTitle,
                request.BannerStyle,
                request.OwnedPlatforms,
                timeProvider.GetUtcNow());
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
            request.GuiltyPleasureGameId,
            timeProvider.GetUtcNow());
        await db.SaveChangesAsync(ct);

        return TypedResults.Ok(await BuildProfileDtoAsync(db, player, timeProvider, ct));
    }

    private static Guid GetUserId(ClaimsPrincipal user)
    {
        var raw = user.FindFirstValue(ClaimTypes.NameIdentifier);
        return Guid.TryParse(raw, out var id) ? id : throw new UnauthorizedAccessException();
    }
}
