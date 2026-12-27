using Domain.Entities;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Staff;

public static class SystemNotes
{
    public static async Task RefusedTextAsync(
        AppDbContext db, Guid userId, RefusedText refused, DateTimeOffset now, CancellationToken ct)
    {
        db.ChangeTracker.Clear();

        var note = StaffNote.FromSystem(
            userId, $"Texto recusado em {refused.Field} por “{refused.Word}”: “{refused.Text}”", now);
        if (await db.StaffNotes.AnyAsync(n => n.UserId == userId && n.Text == note.Text, ct))
        {
            return;
        }

        db.StaffNotes.Add(note);
        await db.SaveChangesAsync(ct);
    }
}
