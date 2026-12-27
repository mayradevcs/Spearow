using Api.Endpoints;
using System.Security.Claims;
using Application.DTOs;
using Domain.Entities;
using Infrastructure.Data;
using Infrastructure.Media;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Profile;

public static class DeleteAccount
{
    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapDelete("/account", HandleAsync)
            .RequireRateLimiting("auth-strict");
    }

    public static async Task<Results<NoContent, NotFound, BadRequest<string>>> HandleAsync(
        [FromBody] DeleteAccountRequest request,
        ClaimsPrincipal user,
        HttpResponse httpResponse,
        AppDbContext db,
        IPasswordHasher<User> hasher,
        IHostEnvironment environment,
        MediaStore media,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);

        var player = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (player is null)
        {
            return TypedResults.NotFound();
        }

        if (hasher.VerifyHashedPassword(player, player.PasswordHash, request.CurrentPassword) == PasswordVerificationResult.Failed)
        {
            return TypedResults.BadRequest("Senha atual incorreta.");
        }

        var sessions = await db.GameSessions.Where(s => s.UserId == userId).ToListAsync(ct);
        db.GameSessions.RemoveRange(sessions);

        var userGames = await db.UserGames.Where(ug => ug.UserId == userId).ToListAsync(ct);
        db.UserGames.RemoveRange(userGames);

        var friendships = await db.Friendships
            .Where(f => f.RequesterId == userId || f.AddresseeId == userId)
            .ToListAsync(ct);
        db.Friendships.RemoveRange(friendships);

        var notifications = await db.Notifications
            .Where(n => n.RecipientUserId == userId || n.ActorUserId == userId)
            .ToListAsync(ct);
        db.Notifications.RemoveRange(notifications);

        var refreshTokens = await db.RefreshTokens.Where(rt => rt.UserId == userId).ToListAsync(ct);
        db.RefreshTokens.RemoveRange(refreshTokens);

        var verificationTokens = await db.EmailVerificationTokens
            .Where(et => et.UserId == userId)
            .ToListAsync(ct);
        db.EmailVerificationTokens.RemoveRange(verificationTokens);

        var emailCodes = await db.EmailCodes.Where(c => c.UserId == userId).ToListAsync(ct);
        db.EmailCodes.RemoveRange(emailCodes);

        db.Users.Remove(player);
        await db.SaveChangesAsync(ct);
        media.DeleteAvatar(userId);

        httpResponse.Cookies.Delete(AuthEndpoints.RefreshCookieName, new CookieOptions
        {
            HttpOnly = true,
            Secure = !environment.IsDevelopment(),
            SameSite = SameSiteMode.Strict
        });

        return TypedResults.NoContent();
    }
}
