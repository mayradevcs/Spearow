using Api.Features.Friends;
using Api.Features.Staff;
using Domain.Entities;
using Infrastructure.Data;
using Infrastructure.Media;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Profile;

public static class AccountEraser
{
    public static async Task EraseAsync(
        AppDbContext db, MediaStore media, User player, DateTimeOffset now, CancellationToken ct)
    {
        var userId = player.Id;
        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        var given = await db.FeedReactions.AsNoTracking()
            .Where(r => r.UserId == userId)
            .Select(r => new { r.ActivityId, r.Action })
            .ToListAsync(ct);
        await db.FeedReactions.Where(r => r.UserId == userId).ExecuteDeleteAsync(ct);
        foreach (var reaction in given)
        {
            await ReactToActivity.SyncNoticeAsync(
                db, reaction.ActivityId, reaction.Action, isNewReaction: false, now, ct);
        }

        await db.Notifications
            .Where(n => n.RecipientUserId == userId || n.ActorUserId == userId)
            .ExecuteDeleteAsync(ct);
        db.ChangeTracker.Entries<Notification>().ToList().ForEach(e => e.State = EntityState.Detached);

        db.GameSessions.RemoveRange(await db.GameSessions.Where(s => s.UserId == userId).ToListAsync(ct));
        db.UserGames.RemoveRange(await db.UserGames.Where(ug => ug.UserId == userId).ToListAsync(ct));
        db.Friendships.RemoveRange(await db.Friendships
            .Where(f => f.RequesterId == userId || f.AddresseeId == userId).ToListAsync(ct));
        db.RefreshTokens.RemoveRange(await db.RefreshTokens.Where(rt => rt.UserId == userId).ToListAsync(ct));
        db.EmailVerificationTokens.RemoveRange(await db.EmailVerificationTokens
            .Where(et => et.UserId == userId).ToListAsync(ct));
        db.EmailCodes.RemoveRange(await db.EmailCodes.Where(c => c.UserId == userId).ToListAsync(ct));
        db.UserTwoFactors.RemoveRange(await db.UserTwoFactors.Where(t => t.UserId == userId).ToListAsync(ct));
        db.KnownDevices.RemoveRange(await db.KnownDevices.Where(d => d.UserId == userId).ToListAsync(ct));
        db.UserSignals.RemoveRange(await db.UserSignals.Where(s => s.UserId == userId).ToListAsync(ct));
        db.StaffNotes.RemoveRange(await db.StaffNotes.Where(n => n.UserId == userId).ToListAsync(ct));
        db.GameSuggestions.RemoveRange(await db.GameSuggestions
            .Where(s => s.AuthorId == userId && s.Status == SuggestionStatus.Pending).ToListAsync(ct));

        var emailHash = Restrictions.EmailHash(player.NormalizedEmail);
        foreach (var sanction in await db.Sanctions.Where(s => s.UserId == userId).ToListAsync(ct))
        {
            sanction.Detach(emailHash);
        }

        db.Users.Remove(player);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        media.DeleteAvatar(userId);
    }
}
