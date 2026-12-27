using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Infrastructure.Security;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Account;

/// <summary>"Esqueci minha senha": endpoints anônimos do grupo <c>/api/auth</c>.</summary>
public static class PasswordReset
{
    public static void MapEndpoint(IEndpointRouteBuilder auth)
    {
        auth.MapPost("/forgot-password", RequestAsync);
        auth.MapPost("/reset-password", ResetAsync);
    }

    /// <summary>Responde sempre 202 para não revelar se o e-mail tem conta.</summary>
    public static async Task<Accepted> RequestAsync(
        ForgotPasswordRequest request,
        AppDbContext db,
        IBackgroundEmail emails,
        AuthTokenService tokens,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var user = await FindByEmailAsync(db, request.Email, ct);
        if (user is not null)
        {
            var code = await AccountSecurity.IssueCodeAsync(
                db, user.Id, EmailCodePurpose.PasswordReset, tokens, timeProvider.GetUtcNow(), ct);
            if (code is not null)
            {
                emails.Enqueue(
                    user.Email,
                    "Redefinir sua senha no Spearow",
                    $"Código para criar uma nova senha (válido por 15 minutos): {code}. " +
                    "Se não foi você, ignore este e-mail.");
            }
        }

        return TypedResults.Accepted((string?)null);
    }

    public static async Task<Results<NoContent, BadRequest<string>>> ResetAsync(
        ResetPasswordRequest request,
        AppDbContext db,
        IPasswordHasher<User> hasher,
        AuthTokenService tokens,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        const string invalid = "Código inválido ou expirado.";
        var user = await FindByEmailAsync(db, request.Email, ct);
        if (user is null)
        {
            return TypedResults.BadRequest(invalid);
        }

        var now = timeProvider.GetUtcNow();
        if (await AccountSecurity.RedeemCodeAsync(
                db, user.Id, EmailCodePurpose.PasswordReset, request.Code, tokens, now, ct) is null)
        {
            return TypedResults.BadRequest(invalid);
        }

        user.SetPasswordHash(hasher.HashPassword(user, request.NewPassword));
        // O código chegou na caixa de entrada: o endereço está comprovado.
        user.ConfirmEmail();
        await AccountSecurity.RevokeSessionsAsync(db, user.Id, keepFamilyId: null, now, ct);
        await AccountSecurity.ConsumeCodesAsync(db, user.Id, EmailCodePurpose.EmailChange, now, ct);
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    private static Task<User?> FindByEmailAsync(AppDbContext db, string email, CancellationToken ct)
    {
        var normalized = email.Trim().ToLowerInvariant();
        return db.Users.FirstOrDefaultAsync(u => u.NormalizedEmail == normalized, ct);
    }
}
