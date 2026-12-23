using System.Security.Claims;
using Api.Features.Shelf;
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

        publicGroup.MapGet("/profiles/{username}/sessions", GetPublicSessionsByUsernameAsync)
            .RequireRateLimiting("api-read");

        publicGroup.MapGet("/profiles/{username}/shelf", GetPublicShelfByUsernameAsync)
            .RequireRateLimiting("api-read");

        publicGroup.MapGet("/profiles/{username}/friends", GetPublicFriendsByUsernameAsync)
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
        ClaimsPrincipal user,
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

        if (player is null)
        {
            return TypedResults.NotFound();
        }

        var viewerId = ProfileVisibility.TryGetUserId(user);
        var relation = await ProfileVisibility.ResolveViewerRelationAsync(db, viewerId, player.Id, ct);

        if (!player.IsProfilePublic && !relation.CanViewFullProfile)
        {
            return TypedResults.NotFound();
        }

        return TypedResults.Ok(await BuildPublicProfileDtoAsync(db, player, relation, timeProvider, ct));
    }

    public static async Task<Results<Ok<ProfileSessionsResponseDto>, NotFound, ProblemHttpResult>> GetPublicSessionsByUsernameAsync(
        string username,
        ClaimsPrincipal user,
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
            .Where(u => u.NormalizedUsername == normalized)
            .Select(u => new { u.Id, u.IsProfilePublic })
            .FirstOrDefaultAsync(ct);

        if (player is null)
        {
            return TypedResults.NotFound();
        }

        var viewerId = ProfileVisibility.TryGetUserId(user);
        var canView = await ProfileVisibility.CanViewFullProfileAsync(db, viewerId, player.Id, ct);

        if (!canView)
        {
            if (!player.IsProfilePublic)
            {
                return TypedResults.NotFound();
            }

            return TypedResults.Problem(
                title: "Acesso restrito",
                detail: "A linha do tempo é visível apenas para amigos.",
                statusCode: StatusCodes.Status403Forbidden);
        }

        return TypedResults.Ok(await BuildProfileSessionsResponseAsync(db, player.Id, timeProvider, ct));
    }

    public static async Task<Results<Ok<GetMyShelf.Response>, NotFound, ProblemHttpResult>> GetPublicShelfByUsernameAsync(
        string username,
        ClaimsPrincipal user,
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
            .Where(u => u.NormalizedUsername == normalized)
            .Select(u => new { u.Id, u.IsProfilePublic })
            .FirstOrDefaultAsync(ct);

        if (player is null)
        {
            return TypedResults.NotFound();
        }

        var viewerId = ProfileVisibility.TryGetUserId(user);
        var canView = await ProfileVisibility.CanViewFullProfileAsync(db, viewerId, player.Id, ct);

        if (!canView)
        {
            if (!player.IsProfilePublic)
            {
                return TypedResults.NotFound();
            }

            return TypedResults.Problem(
                title: "Acesso restrito",
                detail: "A estante completa é visível apenas para amigos.",
                statusCode: StatusCodes.Status403Forbidden);
        }

        return TypedResults.Ok(await GetMyShelf.BuildResponseAsync(db, player.Id, timeProvider, ct));
    }

    public static async Task<Results<Ok<PublicProfileFriendsResponseDto>, NotFound, ProblemHttpResult>> GetPublicFriendsByUsernameAsync(
        string username,
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct)
    {
        var normalized = User.NormalizeUsername(username);
        if (string.IsNullOrWhiteSpace(normalized))
        {
            return TypedResults.NotFound();
        }

        var player = await db.Users
            .AsNoTracking()
            .Where(u => u.NormalizedUsername == normalized)
            .Select(u => new { u.Id, u.IsProfilePublic })
            .FirstOrDefaultAsync(ct);

        if (player is null)
        {
            return TypedResults.NotFound();
        }

        var viewerId = ProfileVisibility.TryGetUserId(user);
        var canView = await ProfileVisibility.CanViewFullProfileAsync(db, viewerId, player.Id, ct);

        if (!canView)
        {
            if (!player.IsProfilePublic)
            {
                return TypedResults.NotFound();
            }

            return TypedResults.Problem(
                title: "Acesso restrito",
                detail: "A lista de amigos é visível apenas para amigos.",
                statusCode: StatusCodes.Status403Forbidden);
        }

        return TypedResults.Ok(await BuildPublicFriendsResponseAsync(db, player.Id, viewerId, ct));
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
