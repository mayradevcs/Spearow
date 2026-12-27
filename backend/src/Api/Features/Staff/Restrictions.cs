using Domain.Entities;
using Domain.Enums;
using Domain.Services;
using Infrastructure.Data;
using Infrastructure.Security;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Staff;

/// <summary>Punições em vigor, sempre lidas do banco.</summary>
public static class Restrictions
{
    public static string EmailHash(string normalizedEmail) => AuthTokenService.ComputeSha256Hex(normalizedEmail);

    public static IQueryable<Sanction> Active(AppDbContext db, DateTimeOffset now) =>
        db.Sanctions.Where(s => s.Kind != SanctionKind.Warning && s.LiftedAtUtc == null
            && (s.EndsAtUtc == null || s.EndsAtUtc > now));

    /// <summary>A punição mais pesada em vigor sobre a pessoa, se houver.</summary>
    public static Task<Sanction?> CurrentAsync(AppDbContext db, Guid userId, DateTimeOffset now, CancellationToken ct) =>
        Active(db, now).AsNoTracking()
            .Where(s => s.UserId == userId)
            .OrderByDescending(s => s.Kind)
            .FirstOrDefaultAsync(ct);

    public static Task<bool> IsBlockedAsync(AppDbContext db, Guid userId, DateTimeOffset now, CancellationToken ct) =>
        Active(db, now).AnyAsync(s => s.UserId == userId && s.Kind == SanctionKind.Block, ct);

    public static async Task<DateTimeOffset?> SilencedUntilAsync(AppDbContext db, Guid userId, DateTimeOffset now, CancellationToken ct) =>
        (await Active(db, now).AsNoTracking()
            .Where(s => s.UserId == userId && s.Kind == SanctionKind.Silence)
            .OrderByDescending(s => s.EndsAtUtc)
            .FirstOrDefaultAsync(ct))?.EndsAtUtc;

    public static IQueryable<Guid> SilencedIds(AppDbContext db, DateTimeOffset now) =>
        Active(db, now).Where(s => s.Kind == SanctionKind.Silence && s.UserId != null).Select(s => s.UserId!.Value);

    public static string SilencedMessage(DateTimeOffset until) =>
        $"Sua conta está silenciada até {ProductCalendar.ToLocal(until):dd/MM/yyyy 'às' HH:mm}.";
}
