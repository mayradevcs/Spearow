using Api.Features.Staff;
using Api.Endpoints;
using System.Security.Claims;
using Application.DTOs;
using Domain.Entities;
using Domain.Exceptions;
using Infrastructure.Data;
using Infrastructure.Media;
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
            return TypedResults.Ok(await BuildPrivateProfileDtoAsync(db, player, relation, timeProvider, ct));
        }

        return TypedResults.Ok(await BuildPublicProfileDtoAsync(db, player, relation, viewerId, timeProvider, ct));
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
            .Select(u => new { u.Id, u.IsProfilePublic, u.ShowActivityToFriends })
            .FirstOrDefaultAsync(ct);

        if (player is null)
        {
            return TypedResults.NotFound();
        }

        var viewerId = ProfileVisibility.TryGetUserId(user);
        var canView = await ProfileVisibility.CanViewActivityAsync(
            db, viewerId, player.Id, player.ShowActivityToFriends, ct);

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

    public static async Task<Results<Ok<PublicShelfResponseDto>, NotFound>> GetPublicShelfByUsernameAsync(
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
            .Select(u => new { u.Id, u.IsProfilePublic, u.ShowActivityToFriends })
            .FirstOrDefaultAsync(ct);

        if (player is null)
        {
            return TypedResults.NotFound();
        }

        var viewerId = ProfileVisibility.TryGetUserId(user);
        var canView = await ProfileVisibility.CanViewActivityAsync(
            db, viewerId, player.Id, player.ShowActivityToFriends, ct);

        if (!canView)
        {
            return player.IsProfilePublic
                ? TypedResults.Ok(await BuildPublicWishlistResponseAsync(db, player.Id, timeProvider, ct))
                : TypedResults.NotFound();
        }

        return TypedResults.Ok(await BuildPublicShelfResponseAsync(db, player.Id, timeProvider, ct));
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
            .Select(u => new { u.Id, u.IsProfilePublic, u.FriendListVisibility })
            .FirstOrDefaultAsync(ct);

        if (player is null)
        {
            return TypedResults.NotFound();
        }

        var viewerId = ProfileVisibility.TryGetUserId(user);
        var canViewFullProfile = await ProfileVisibility.CanViewFullProfileAsync(db, viewerId, player.Id, ct);

        if (!ProfileVisibility.CanViewFriends(
                player.FriendListVisibility,
                viewerId == player.Id,
                player.IsProfilePublic,
                canViewFullProfile))
        {
            if (!player.IsProfilePublic && !canViewFullProfile)
            {
                return TypedResults.NotFound();
            }

            return TypedResults.Problem(
                title: "Acesso restrito",
                detail: "A lista de amigos não está visível para você.",
                statusCode: StatusCodes.Status403Forbidden);
        }

        return TypedResults.Ok(await BuildPublicFriendsResponseAsync(db, player.Id, viewerId, canViewFullProfile, ct));
    }

    public static async Task<Results<Ok<PlayerProfileDto>, NotFound>> GetAsync(
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);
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
        MediaStore media,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);
        var player = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (player is null)
        {
            return TypedResults.NotFound();
        }

        try
        {
            // Foto nova chega como data URL; a atual volta como o caminho que o servidor deu.
            var avatarUrl = request.AvatarUrl?.Trim();
            byte[]? upload = null;
            if (avatarUrl?.StartsWith("data:", StringComparison.OrdinalIgnoreCase) == true)
            {
                upload = MediaStore.EncodeAvatar(avatarUrl);
                avatarUrl = MediaStore.AvatarUrl(userId, timeProvider.GetUtcNow().ToUnixTimeMilliseconds());
            }

            var before = (player.DisplayName, player.Bio, player.AvatarUrl);
            var silencedUntil = await Restrictions.SilencedUntilAsync(db, userId, timeProvider.GetUtcNow(), ct);
            player.UpdateProfile(
                request.DisplayName,
                request.Bio,
                request.FavoritePlatform,
                avatarUrl,
                isProfilePublic: null,
                request.BannerStyle,
                request.OwnedPlatforms,
                timeProvider.GetUtcNow());

            // Silenciado ainda ajusta plataformas e banner, mas não nome, bio nem foto.
            if (silencedUntil is { } until && before != (player.DisplayName, player.Bio, player.AvatarUrl))
            {
                return TypedResults.BadRequest(Restrictions.SilencedMessage(until));
            }

            await db.SaveChangesAsync(ct);

            // O arquivo só muda depois que o perfil foi aceito e salvo.
            if (upload is not null) await media.WriteAvatarAsync(userId, upload, ct);
            else if (player.AvatarUrl is null) media.DeleteAvatar(userId);
        }
        catch (DomainException ex) when (ex.Refused is not null)
        {
            await SystemNotes.RefusedTextAsync(db, userId, ex.Refused, timeProvider.GetUtcNow(), ct);
            return TypedResults.BadRequest(ex.Message);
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
        var userId = EndpointHelpers.GetUserId(user);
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
}
