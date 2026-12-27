using System.Security.Cryptography;
using Api.Endpoints;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Infrastructure.Security;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Account;

/// <summary>Regras compartilhadas entre as fatias de conta e a redefinição de senha.</summary>
internal static class AccountSecurity
{
    private static readonly TimeSpan CodeCooldown = TimeSpan.FromMinutes(1);
    private const int MaxCodesPerHour = 5;

    internal static async Task<Guid?> FindCurrentSessionAsync(
        AppDbContext db,
        Guid userId,
        HttpRequest request,
        CancellationToken ct)
    {
        if (!request.Cookies.TryGetValue(AuthEndpoints.RefreshCookieName, out var rawRefresh))
        {
            return null;
        }

        var hash = AuthTokenService.ComputeSha256Hex(rawRefresh);
        return await db.RefreshTokens
            .Where(t => t.UserId == userId && t.TokenHashSha256 == hash)
            .Select(t => (Guid?)t.FamilyId)
            .FirstOrDefaultAsync(ct);
    }

    /// <summary>Marca as sessões como revogadas; quem chama salva.</summary>
    internal static async Task RevokeSessionsAsync(
        AppDbContext db,
        Guid userId,
        Guid? keepFamilyId,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var tokens = await db.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAt == null && t.FamilyId != keepFamilyId)
            .ToListAsync(ct);
        foreach (var token in tokens)
        {
            token.Revoke(now);
        }
    }

    internal static async Task ConsumeCodesAsync(
        AppDbContext db,
        Guid userId,
        EmailCodePurpose purpose,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var pending = await db.EmailCodes
            .Where(c => c.UserId == userId && c.Purpose == purpose && c.ConsumedAt == null)
            .ToListAsync(ct);
        foreach (var code in pending)
        {
            code.Consume(now);
        }
    }

    /// <summary>
    /// Cria um novo código de 6 dígitos e invalida os anteriores.
    /// Devolve nulo quando o limite de pedidos foi atingido.
    /// </summary>
    internal static async Task<string?> IssueCodeAsync(
        AppDbContext db,
        Guid userId,
        EmailCodePurpose purpose,
        AuthTokenService tokens,
        DateTimeOffset now,
        CancellationToken ct,
        string? newEmail = null)
    {
        var issuedAt = await db.EmailCodes
            .AsNoTracking()
            .Where(c => c.UserId == userId && c.Purpose == purpose)
            .Select(c => c.CreatedAtUtc)
            .ToListAsync(ct);

        if (issuedAt.Any(at => now - at < CodeCooldown) ||
            issuedAt.Count(at => now - at < TimeSpan.FromHours(1)) >= MaxCodesPerHour)
        {
            return null;
        }

        await ConsumeCodesAsync(db, userId, purpose, now, ct);

        var code = RandomNumberGenerator.GetInt32(1_000_000).ToString("D6");
        db.EmailCodes.Add(EmailCode.Create(userId, purpose, tokens.ComputeEmailCodeHash(userId, code), now, newEmail));
        await db.SaveChangesAsync(ct);
        return code;
    }

    /// <summary>Confere o código vigente e conta a tentativa errada.</summary>
    internal static async Task<EmailCode?> RedeemCodeAsync(
        AppDbContext db,
        Guid userId,
        EmailCodePurpose purpose,
        string code,
        AuthTokenService tokens,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var entity = await db.EmailCodes
            .FirstOrDefaultAsync(c => c.UserId == userId && c.Purpose == purpose && c.ConsumedAt == null, ct);
        if (entity is null)
        {
            return null;
        }

        var accepted = entity.TryConsume(tokens.ComputeEmailCodeHash(userId, code.Trim()), now);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            // Outra tentativa mexeu no código ao mesmo tempo: só uma conta por vez.
            db.ChangeTracker.Clear();
            return null;
        }

        return accepted ? entity : null;
    }
}
