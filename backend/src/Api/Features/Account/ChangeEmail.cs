using System.Security.Claims;
using Api.Endpoints;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Infrastructure.Email;
using Infrastructure.Security;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Account;

/// <summary>
/// Troca de e-mail em dois passos: um código vai para o endereço novo (e um aviso
/// para o antigo); o e-mail só muda quando o código é devolvido.
/// </summary>
public static class ChangeEmail
{
    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPost("/account/email", RequestAsync)
            .RequireRateLimiting("auth-strict");
        group.MapPost("/account/email/confirm", ConfirmAsync)
            .RequireRateLimiting("auth-strict");
    }

    public static async Task<Results<Accepted, NotFound, BadRequest<string>, Conflict<string>>> RequestAsync(
        ChangeEmailRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        IPasswordHasher<User> hasher,
        IEmailSender emailSender,
        AuthTokenService tokens,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(principal);
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null)
        {
            return TypedResults.NotFound();
        }

        if (hasher.VerifyHashedPassword(user, user.PasswordHash, request.CurrentPassword) == PasswordVerificationResult.Failed)
        {
            return TypedResults.BadRequest("Senha atual incorreta.");
        }

        var newEmail = request.NewEmail.Trim().ToLowerInvariant();
        if (newEmail == user.NormalizedEmail)
        {
            return TypedResults.BadRequest("Este já é o e-mail da sua conta.");
        }

        if (await db.Users.AnyAsync(u => u.NormalizedEmail == newEmail, ct))
        {
            return TypedResults.Conflict("Este e-mail já está em uso.");
        }

        var code = await AccountSecurity.IssueCodeAsync(
            db, userId, EmailCodePurpose.EmailChange, tokens, timeProvider.GetUtcNow(), ct, newEmail);
        if (code is null)
        {
            return TypedResults.BadRequest("Aguarde um pouco antes de pedir outro código.");
        }

        await emailSender.SendAsync(
            newEmail,
            "Seu código para trocar o e-mail no Spearow",
            $"Código de confirmação (válido por 15 minutos): {code}",
            ct);
        await emailSender.SendAsync(
            user.Email,
            "Pedido de troca de e-mail no Spearow",
            $"Alguém pediu para trocar o e-mail da sua conta para {newEmail}. " +
            "Se não foi você, altere sua senha agora: isso cancela o pedido.",
            ct);

        return TypedResults.Accepted((string?)null);
    }

    public static async Task<Results<NoContent, NotFound, BadRequest<string>, Conflict<string>>> ConfirmAsync(
        ConfirmEmailChangeRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        AuthTokenService tokens,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(principal);
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null)
        {
            return TypedResults.NotFound();
        }

        var redeemed = await AccountSecurity.RedeemCodeAsync(
            db, userId, EmailCodePurpose.EmailChange, request.Code, tokens, timeProvider.GetUtcNow(), ct);
        if (redeemed?.NewEmail is not { } newEmail)
        {
            return TypedResults.BadRequest("Código inválido ou expirado.");
        }

        if (await db.Users.AnyAsync(u => u.NormalizedEmail == newEmail && u.Id != userId, ct))
        {
            return TypedResults.Conflict("Este e-mail já está em uso.");
        }

        user.ChangeEmail(newEmail);
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
}
