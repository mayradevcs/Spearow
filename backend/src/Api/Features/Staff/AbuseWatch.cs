using Api.Features.Notifications;
using Domain.Entities;
using Domain.Enums;
using Domain.Services;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Staff;

/// <summary>Repetições que viram observação do "Sistema". Só as denúncias chegam a silenciar, por pouco tempo.</summary>
public static class AbuseWatch
{
    private const int RequestsInBurst = 15;
    private const int RefusalsInWeek = 10;
    private const int RejectionsInRow = 5;
    private const int AccountsPerIp = 3;
    private const int ReportersToSilence = 5;
    private static readonly TimeSpan ReportSilence = TimeSpan.FromHours(8);
    private static readonly TimeSpan Burst = TimeSpan.FromMinutes(10);
    private static readonly TimeSpan Week = TimeSpan.FromDays(7);
    private static readonly TimeSpan Day = TimeSpan.FromDays(1);

    /// <summary>
    /// Muitas pessoas diferentes denunciando em um dia silenciam por algumas horas, até a equipe conferir.
    /// Não vale para moderador para cima, para um grupo não conseguir desligar a moderação.
    /// </summary>
    public static async Task ReportedAsync(AppDbContext db, Guid targetId, DateTimeOffset now, CancellationToken ct)
    {
        var target = await db.Users.AsNoTracking()
            .Where(u => u.Id == targetId && u.Role < UserRole.Moderator)
            .Select(u => new { u.Username, u.NormalizedEmail })
            .FirstOrDefaultAsync(ct);
        if (target is null || await Restrictions.CurrentAsync(db, targetId, now, ct) is not null)
        {
            return;
        }

        // Denúncias que já silenciaram uma vez não contam de novo.
        var since = now - Day;
        var last = await db.Sanctions.AsNoTracking()
            .Where(s => s.UserId == targetId && s.ActorUsername == StaffNote.SystemAuthor)
            .OrderByDescending(s => s.CreatedAtUtc)
            .FirstOrDefaultAsync(ct);
        if (last is not null && last.CreatedAtUtc > since)
        {
            since = last.CreatedAtUtc;
        }

        var key = targetId.ToString();
        var reporters = await db.UserSignals
            .Where(s => s.Kind == SignalKind.Report && s.Key == key && s.AtUtc > since)
            .Select(s => s.UserId)
            .Distinct()
            .CountAsync(ct);
        if (reporters < ReportersToSilence)
        {
            return;
        }

        db.Sanctions.Add(Sanction.AutomaticSilence(
            targetId, Restrictions.EmailHash(target.NormalizedEmail), target.Username,
            $"Várias denúncias em um dia. A equipe vai conferir.", now, ReportSilence));
        db.ModerationLog.Add(ModerationLogEntry.Create(
            StaffNote.SystemAuthor, $"silenciou @{target.Username} por {ReportSilence.TotalHours:0}h (denúncias)", now));
        await StaffNotices.ToRoleAsync(
            db, UserRole.Moderator, targetId, NotificationType.SanctionByStaff,
            $"recebeu silêncio automático de {ReportSilence.TotalHours:0}h por várias denúncias. Confira.", now, ct);
        await db.SaveChangesAsync(ct);
    }

    public static Task FriendRequestSentAsync(AppDbContext db, Guid userId, DateTimeOffset now, CancellationToken ct) =>
        CountAsync(db, userId, SignalKind.FriendRequestSent, Burst, RequestsInBurst,
            $"Mandou {RequestsInBurst} pedidos de amizade em 10 minutos", now, ct);

    public static Task FriendRequestRefusedAsync(AppDbContext db, Guid requesterId, DateTimeOffset now, CancellationToken ct) =>
        CountAsync(db, requesterId, SignalKind.FriendRequestRefused, Week, RefusalsInWeek,
            $"Teve {RefusalsInWeek} pedidos de amizade recusados em uma semana", now, ct);

    public static async Task RefusedSuggestionsAsync(
        AppDbContext db, IEnumerable<Guid> authorIds, DateTimeOffset now, CancellationToken ct)
    {
        foreach (var authorId in authorIds)
        {
            var last = await db.GameSuggestions.AsNoTracking()
                .Where(s => s.AuthorId == authorId && s.Status != SuggestionStatus.Pending)
                .OrderByDescending(s => s.DecidedAtUtc)
                .Take(RejectionsInRow)
                .Select(s => s.Status)
                .ToListAsync(ct);
            if (last.Count == RejectionsInRow && last.All(s => s == SuggestionStatus.Rejected))
            {
                await NoteAsync(db, authorId, $"Teve {RejectionsInRow} sugestões recusadas seguidas", now, ct);
            }
        }
    }

    /// <summary>Conta nova: o IP já foi de um banido, ou é o terceiro cadastro dele no dia.</summary>
    public static async Task SignupAsync(AppDbContext db, Guid userId, string ipHash, DateTimeOffset now, CancellationToken ct)
    {
        var since = now - Day;
        db.UserSignals.RemoveRange(await db.UserSignals
            .Where(s => s.Kind == SignalKind.Signup && s.AtUtc < since).ToListAsync(ct));
        db.UserSignals.Add(UserSignal.Create(userId, SignalKind.Signup, now, ipHash));
        await db.SaveChangesAsync(ct);

        // O bloqueio por IP vence em 30 dias; depois disso a conta passa, mas a equipe fica sabendo.
        if (await db.SignupBlocks.AnyAsync(b => b.Kind == SignupBlockKind.Ip && b.Hash == ipHash, ct))
        {
            await NoteAsync(db, userId, "Conta criada num IP que já foi de uma pessoa banida", now, ct);
        }

        if (await db.UserSignals.CountAsync(s => s.Kind == SignalKind.Signup && s.Key == ipHash, ct) >= AccountsPerIp)
        {
            await NoteAsync(db, userId, $"{AccountsPerIp} contas ou mais criadas no mesmo IP em um dia", now, ct);
        }
    }

    private static async Task CountAsync(
        AppDbContext db, Guid userId, SignalKind kind, TimeSpan window, int limit, string text,
        DateTimeOffset now, CancellationToken ct)
    {
        var since = now - window;
        db.UserSignals.RemoveRange(await db.UserSignals
            .Where(s => s.UserId == userId && s.Kind == kind && s.AtUtc < since).ToListAsync(ct));
        db.UserSignals.Add(UserSignal.Create(userId, kind, now));
        await db.SaveChangesAsync(ct);

        if (await db.UserSignals.CountAsync(s => s.UserId == userId && s.Kind == kind, ct) >= limit)
        {
            await NoteAsync(db, userId, text, now, ct);
        }
    }

    /// <summary>A data no texto faz a mesma observação aparecer no máximo uma vez por dia.</summary>
    private static async Task NoteAsync(AppDbContext db, Guid userId, string text, DateTimeOffset now, CancellationToken ct)
    {
        var note = StaffNote.FromSystem(userId, $"{text} ({ProductCalendar.ToLocal(now):dd/MM/yyyy}).", now);
        if (await db.StaffNotes.AnyAsync(n => n.UserId == userId && n.Text == note.Text, ct))
        {
            return;
        }

        db.StaffNotes.Add(note);
        await db.SaveChangesAsync(ct);
    }
}
