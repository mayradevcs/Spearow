using Domain.Enums;
using Domain.Entities;
using Infrastructure.Data;
using Infrastructure.Security;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Staff;

/// <summary>Quem foi banido não volta: e-mail e navegador para sempre, IP por 30 dias.</summary>
public static class SignupGuard
{
    public const string DeviceCookie = "spearow_device";

    public static async Task<bool> IsRefusedAsync(
        AppDbContext db,
        HttpContext http,
        AuthTokenService tokens,
        string normalizedEmail,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var emailHash = Restrictions.EmailHash(normalizedEmail);
        if (await Restrictions.Active(db, now).AnyAsync(s => s.Kind == SanctionKind.Ban && s.EmailHash == emailHash, ct))
        {
            return true;
        }

        var hashes = new List<string>();
        if (http.Request.Cookies.TryGetValue(DeviceCookie, out var device) && !string.IsNullOrWhiteSpace(device))
        {
            hashes.Add(AuthTokenService.ComputeSha256Hex(device));
        }

        if (http.Connection.RemoteIpAddress is { } ip)
        {
            hashes.Add(tokens.ComputeIpHash(ip.ToString()));
        }

        return await db.SignupBlocks.AnyAsync(
            b => hashes.Contains(b.Hash) && (b.UntilUtc == null || b.UntilUtc > now), ct);
    }
}
