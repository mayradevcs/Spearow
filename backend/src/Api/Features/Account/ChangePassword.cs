using System.Security.Claims;
using Api.Endpoints;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Account;

public static class ChangePassword
{
    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPut("/account/password", HandleAsync)
            .RequireRateLimiting("auth-strict");
    }

    public static async Task<Results<NoContent, NotFound, BadRequest<string>>> HandleAsync(
        ChangePasswordRequest request,
        ClaimsPrincipal principal,
        HttpRequest httpRequest,
        AppDbContext db,
        IPasswordHasher<User> hasher,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(principal);
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null)
        {
            return TypedResults.NotFound();
        }

        // 400 e não 401: o cliente trata 401 como sessão expirada.
        if (hasher.VerifyHashedPassword(user, user.PasswordHash, request.CurrentPassword) == PasswordVerificationResult.Failed)
        {
            return TypedResults.BadRequest("Senha atual incorreta.");
        }

        user.SetPasswordHash(hasher.HashPassword(user, request.NewPassword));

        // Derruba os outros dispositivos e qualquer troca de e-mail pendente.
        var now = timeProvider.GetUtcNow();
        var currentSession = await AccountSecurity.FindCurrentSessionAsync(db, userId, httpRequest, ct);
        await AccountSecurity.RevokeSessionsAsync(db, userId, currentSession, now, ct);
        await AccountSecurity.ConsumeCodesAsync(db, userId, EmailCodePurpose.EmailChange, now, ct);

        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
}
