using System.Security.Claims;
using Api.Endpoints;
using Api.Features.Notifications;
using Api.Features.Staff;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Profile;

/// <summary>Denunciar um perfil: vira observação para a equipe e aviso para o Dono. Muitas seguidas silenciam por pouco tempo.</summary>
public static class ReportPlayer
{
    private const int MaxPerDay = 10;
    private const string OtherTopic = "Other";

    private static readonly Dictionary<string, (string Label, SignalKind Kind)> Topics = new()
    {
        ["Name"] = ("Nome ofensivo", SignalKind.Report),
        ["Bio"] = ("Bio ofensiva", SignalKind.Report),
        ["Photo"] = ("Foto obscena", SignalKind.SeriousReport),
        ["Hate"] = ("Racismo ou discurso de ódio", SignalKind.SeriousReport),
        ["Harassment"] = ("Assédio ou ameaça", SignalKind.Report),
        [OtherTopic] = ("Outro", SignalKind.Report)
    };

    public static void MapEndpoint(IEndpointRouteBuilder api) =>
        api.MapPost("/profile/{username}/report", HandleAsync).RequireRateLimiting("api-write");

    private static async Task<Results<NoContent, NotFound, BadRequest<string>>> HandleAsync(
        string username,
        ReportRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var now = timeProvider.GetUtcNow();
        var userId = EndpointHelpers.GetUserId(principal);
        if (await Restrictions.SilencedUntilAsync(db, userId, now, ct) is { } until)
        {
            return TypedResults.BadRequest(Restrictions.SilencedMessage(until));
        }

        if (request.Topic is null || !Topics.TryGetValue(request.Topic, out var topic))
        {
            return TypedResults.BadRequest("Escolha o assunto da denúncia.");
        }

        var details = request.Details?.Trim() ?? string.Empty;
        if (details.Length > StaffNote.MaxLength || (details.Length == 0 && request.Topic == OtherTopic))
        {
            return TypedResults.BadRequest($"Conte o que aconteceu, com até {StaffNote.MaxLength} caracteres.");
        }

        var handle = User.NormalizeUsername(username);
        var target = await db.Users.AsNoTracking()
            .Where(u => u.NormalizedUsername == handle && u.Id != userId && u.Role != UserRole.Owner)
            .Select(u => new { u.Id, u.Username })
            .FirstOrDefaultAsync(ct);
        var reporter = await db.Users.AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => u.Username)
            .FirstOrDefaultAsync(ct);
        if (target is null || reporter is null)
        {
            return TypedResults.NotFound();
        }

        var since = now - TimeSpan.FromDays(1);
        db.UserSignals.RemoveRange(await db.UserSignals
            .Where(s => s.UserId == userId && (s.Kind == SignalKind.Report || s.Kind == SignalKind.SeriousReport) && s.AtUtc < since).ToListAsync(ct));
        var recent = await db.UserSignals.AsNoTracking()
            .Where(s => s.UserId == userId && (s.Kind == SignalKind.Report || s.Kind == SignalKind.SeriousReport) && s.AtUtc >= since)
            .Select(s => s.Key)
            .ToListAsync(ct);
        // Repetir a denúncia no mesmo dia responde igual, sem anotar de novo.
        if (recent.Contains(target.Id.ToString()))
        {
            return TypedResults.NoContent();
        }

        if (recent.Count >= MaxPerDay)
        {
            return TypedResults.BadRequest("Você já fez muitas denúncias hoje. Tente amanhã.");
        }

        db.UserSignals.Add(UserSignal.Create(userId, topic.Kind, now, target.Id.ToString()));
        db.StaffNotes.Add(StaffNote.FromSystem(target.Id, $"Denúncia de @{reporter} ({topic.Label}){(details.Length > 0 ? $": {details}" : ".")}", now));
        await StaffNotices.ToOwnerAsync(db, userId, NotificationType.Report, $"denunciou @{target.Username}: {topic.Label.ToLowerInvariant()}.", now, ct);
        await db.SaveChangesAsync(ct);
        await AbuseWatch.ReportedAsync(db, target.Id, now, ct);
        return TypedResults.NoContent();
    }
}
