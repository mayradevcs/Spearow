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
        TimeProvider timeProvider,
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

        await AccountEraser.EraseAsync(db, media, player, timeProvider.GetUtcNow(), ct);

        httpResponse.Cookies.Delete(AuthEndpoints.RefreshCookieName, new CookieOptions
        {
            HttpOnly = true,
            Secure = !environment.IsDevelopment(),
            SameSite = SameSiteMode.Strict
        });

        return TypedResults.NoContent();
    }
}
