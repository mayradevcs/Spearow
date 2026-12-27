using System.Security.Claims;
using Api.Endpoints;
using Application.DTOs;
using Domain.Entities;
using Infrastructure.Data;
using Infrastructure.Security;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Account;

/// <summary>Ativar, desativar e renovar os códigos da verificação em duas etapas.</summary>
public static class TwoFactor
{
    private const string WrongPassword = "Senha incorreta.";
    private const string WrongCode = "Código inválido.";

    public static void MapEndpoint(IEndpointRouteBuilder api)
    {
        var group = api.MapGroup("/account/two-factor");
        group.MapGet("/", GetStatusAsync).RequireRateLimiting("api-read");
        // Tudo que confere senha ou código usa o limite contra tentativa e erro.
        group.MapPost("/setup", SetupAsync).RequireRateLimiting("auth-strict");
        group.MapPost("/enable", EnableAsync).RequireRateLimiting("auth-strict");
        group.MapPost("/disable", DisableAsync).RequireRateLimiting("auth-strict");
        group.MapPost("/recovery-codes", RenewRecoveryCodesAsync).RequireRateLimiting("auth-strict");
    }

    private static async Task<Ok<TwoFactorStatusDto>> GetStatusAsync(
        ClaimsPrincipal principal,
        AppDbContext db,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(principal);
        var entry = await db.UserTwoFactors.AsNoTracking().FirstOrDefaultAsync(t => t.UserId == userId, ct);
        var enabled = entry?.IsEnabled ?? false;
        return TypedResults.Ok(new TwoFactorStatusDto(enabled, enabled ? entry!.RecoveryCodeHashes.Count : 0));
    }

    private static async Task<Results<Ok<TwoFactorSetupDto>, BadRequest<string>, UnauthorizedHttpResult>> SetupAsync(
        TwoFactorPasswordRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        IPasswordHasher<User> hasher,
        TwoFactorService twoFactor,
        CancellationToken ct)
    {
        var user = await FindUserAsync(db, principal, ct);
        if (user is null) return TypedResults.Unauthorized();
        if (!PasswordMatches(hasher, user, request.CurrentPassword)) return TypedResults.BadRequest(WrongPassword);

        var entry = await db.UserTwoFactors.FirstOrDefaultAsync(t => t.UserId == user.Id, ct);
        if (entry?.IsEnabled == true)
        {
            return TypedResults.BadRequest("A verificação em duas etapas já está ativa.");
        }

        var setup = twoFactor.CreateSetup(user.Email);
        if (entry is null) db.UserTwoFactors.Add(UserTwoFactor.Create(user.Id, setup.ProtectedSecret));
        else entry.ReplaceSecret(setup.ProtectedSecret);
        await db.SaveChangesAsync(ct);

        return TypedResults.Ok(new TwoFactorSetupDto(setup.Secret, setup.QrCodeDataUrl));
    }

    private static async Task<Results<Ok<RecoveryCodesDto>, BadRequest<string>, UnauthorizedHttpResult>> EnableAsync(
        EnableTwoFactorRequest request,
        ClaimsPrincipal principal,
        HttpRequest httpRequest,
        AppDbContext db,
        TwoFactorService twoFactor,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var user = await FindUserAsync(db, principal, ct);
        if (user is null) return TypedResults.Unauthorized();

        var entry = await db.UserTwoFactors.FirstOrDefaultAsync(t => t.UserId == user.Id, ct);
        if (entry is null || entry.IsEnabled || !twoFactor.TryRedeem(entry, request.Code))
        {
            return TypedResults.BadRequest(WrongCode);
        }

        var now = timeProvider.GetUtcNow();
        var (codes, hashes) = twoFactor.CreateRecoveryCodes(user.Id);
        entry.Enable(hashes, now);

        // Quem já estava dentro sem o segundo fator sai; só a sessão atual fica.
        var current = await AccountSecurity.FindCurrentSessionAsync(db, user.Id, httpRequest, ct);
        await AccountSecurity.RevokeSessionsAsync(db, user.Id, current, now, ct);
        await db.SaveChangesAsync(ct);

        return TypedResults.Ok(new RecoveryCodesDto(codes));
    }

    private static async Task<Results<NoContent, BadRequest<string>, UnauthorizedHttpResult>> DisableAsync(
        TwoFactorConfirmationRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        IPasswordHasher<User> hasher,
        TwoFactorService twoFactor,
        CancellationToken ct)
    {
        var user = await FindUserAsync(db, principal, ct);
        if (user is null) return TypedResults.Unauthorized();
        if (!PasswordMatches(hasher, user, request.CurrentPassword)) return TypedResults.BadRequest(WrongPassword);

        var entry = await db.UserTwoFactors.FirstOrDefaultAsync(t => t.UserId == user.Id, ct);
        if (entry is not { IsEnabled: true } || !twoFactor.TryRedeem(entry, request.Code))
        {
            return TypedResults.BadRequest(WrongCode);
        }

        db.UserTwoFactors.Remove(entry);
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    private static async Task<Results<Ok<RecoveryCodesDto>, BadRequest<string>, UnauthorizedHttpResult>> RenewRecoveryCodesAsync(
        TwoFactorConfirmationRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        IPasswordHasher<User> hasher,
        TwoFactorService twoFactor,
        CancellationToken ct)
    {
        var user = await FindUserAsync(db, principal, ct);
        if (user is null) return TypedResults.Unauthorized();
        if (!PasswordMatches(hasher, user, request.CurrentPassword)) return TypedResults.BadRequest(WrongPassword);

        var entry = await db.UserTwoFactors.FirstOrDefaultAsync(t => t.UserId == user.Id, ct);
        if (entry is not { IsEnabled: true } || !twoFactor.TryRedeem(entry, request.Code))
        {
            return TypedResults.BadRequest(WrongCode);
        }

        var (codes, hashes) = twoFactor.CreateRecoveryCodes(user.Id);
        entry.ReplaceRecoveryCodes(hashes);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new RecoveryCodesDto(codes));
    }

    private static Task<User?> FindUserAsync(AppDbContext db, ClaimsPrincipal principal, CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(principal);
        return db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct);
    }

    private static bool PasswordMatches(IPasswordHasher<User> hasher, User user, string password) =>
        hasher.VerifyHashedPassword(user, user.PasswordHash, password) != PasswordVerificationResult.Failed;
}
