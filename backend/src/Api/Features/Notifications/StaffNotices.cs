using Api.Features.Staff;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Notifications;

/// <summary>Avisos da equipe no sininho. Ninguém é avisado do que ele mesmo fez.</summary>
public static class StaffNotices
{
    /// <summary>Quem tem o cargo mínimo e não está punido.</summary>
    private static Task<List<Guid>> StaffAsync(AppDbContext db, UserRole minimum, DateTimeOffset now, CancellationToken ct) =>
        db.Users.AsNoTracking()
            .Where(u => u.Role >= minimum
                && !Restrictions.Active(db, now).Any(s => s.UserId == u.Id))
            .Select(u => u.Id)
            .ToListAsync(ct);

    public static Task ToOwnerAsync(
        AppDbContext db, Guid actorId, NotificationType type, string message, DateTimeOffset now, CancellationToken ct) =>
        ToRoleAsync(db, UserRole.Owner, actorId, type, message, now, ct);

    public static async Task ToRoleAsync(
        AppDbContext db, UserRole minimum, Guid actorId, NotificationType type, string message,
        DateTimeOffset now, CancellationToken ct)
    {
        foreach (var recipient in (await StaffAsync(db, minimum, now, ct)).Where(id => id != actorId))
        {
            db.Notifications.Add(Notification.Create(recipient, actorId, type, actorId, now, message));
        }
    }

    /// <summary>
    /// Um aviso só com o total esperando. Chame depois de gravar a fila: com <paramref name="actorId"/>,
    /// há sugestão nova dele; sem, só corrige o número de quem já tem o aviso.
    /// </summary>
    public static async Task RefreshWaitingAsync(AppDbContext db, Guid? actorId, DateTimeOffset now, CancellationToken ct)
    {
        var unread = await db.Notifications
            .Where(n => n.Type == NotificationType.SuggestionsWaiting && !n.IsRead)
            .ToListAsync(ct);
        var waiting = await db.GameSuggestions.CountAsync(s => s.Status == SuggestionStatus.Pending, ct);
        var recipients = actorId is { } actor
            ? (await StaffAsync(db, UserRole.Admin, now, ct)).Where(id => id != actor).ToList()
            : unread.Select(n => n.RecipientUserId).ToList();

        db.Notifications.RemoveRange(unread.Where(n => recipients.Contains(n.RecipientUserId)));
        if (waiting > 0)
        {
            var message = waiting == 1 ? "1 sugestão esperando aprovação." : $"{waiting} sugestões esperando aprovação.";
            db.Notifications.AddRange(recipients.Select(to => Notification.Create(
                to, actorId ?? unread.First(n => n.RecipientUserId == to).ActorUserId,
                NotificationType.SuggestionsWaiting, Guid.Empty, now, message)));
        }

        await db.SaveChangesAsync(ct);
    }
}
