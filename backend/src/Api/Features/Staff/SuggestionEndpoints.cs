using System.Security.Claims;
using Api.Endpoints;
using Api.Features.Notifications;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Staff;

/// <summary>A fila de correções: admin para cima aprova ou recusa, nunca a própria.</summary>
public static class SuggestionEndpoints
{
    private const int MaxPending = 300;
    private const int MaxDecided = 100;

    public static void MapEndpoints(IEndpointRouteBuilder api)
    {
        var suggestions = api.MapGroup("/staff/suggestions").RequireRole(UserRole.Admin);
        suggestions.MapGet("", ListAsync).RequireRateLimiting("api-read");
        suggestions.MapPost("/decide", DecideAsync).RequireRateLimiting("api-write");
    }

    private static async Task<Ok<List<SuggestionDto>>> ListAsync(
        ClaimsPrincipal principal, AppDbContext db, CancellationToken ct, bool decided = false)
    {
        var userId = EndpointHelpers.GetUserId(principal);
        var suggestions = db.GameSuggestions.AsNoTracking()
            .Where(s => (s.Status == SuggestionStatus.Pending) != decided);
        // Versão 7 do Guid ordena por criação; o SQLite não ordena DateTimeOffset.
        var page = decided
            ? suggestions.OrderByDescending(s => s.DecidedAtUtc).Take(MaxDecided)
            : suggestions.OrderBy(s => s.Id).Take(MaxPending);

        var rows = await page
            .Join(db.Games.AsNoTracking(), s => s.GameId, g => g.Id, (s, g) => new
            {
                Suggestion = s,
                g.Title,
                g.CoverUrl,
                g.MainStoryMinutes,
                g.ExplorerMinutes,
                g.CompletionistMinutes
            })
            .ToListAsync(ct);

        return TypedResults.Ok(rows
            .Select(r => new SuggestionDto(
                r.Suggestion.Id,
                r.Suggestion.GameId,
                r.Title,
                r.CoverUrl,
                r.Suggestion.Field.ToString(),
                r.Suggestion.OldValue,
                r.Suggestion.NewValue,
                GameCorrections.CurrentValue(
                    r.Suggestion.Field, r.MainStoryMinutes, r.ExplorerMinutes, r.CompletionistMinutes, r.CoverUrl),
                r.Suggestion.AuthorUsername,
                r.Suggestion.AuthorId == userId,
                r.Suggestion.Note,
                r.Suggestion.CreatedAtUtc,
                r.Suggestion.Status.ToString(),
                r.Suggestion.DecidedByUsername,
                r.Suggestion.DecidedAtUtc))
            .ToList());
    }

    private static async Task<Results<NoContent, BadRequest<string>, Conflict<string>, ForbidHttpResult>> DecideAsync(
        DecideSuggestionsRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var now = timeProvider.GetUtcNow();
        var actor = (await StaffAccess.ActorAsync(db, principal, now, ct))!;
        var userId = EndpointHelpers.GetUserId(principal);

        var seen = request.Approve.DistinctBy(a => a.Id).ToDictionary(a => a.Id, a => a.CurrentValue);
        var ids = seen.Keys.Concat(request.Reject).Distinct().ToList();
        var rows = await db.GameSuggestions
            .Where(s => ids.Contains(s.Id) && s.Status == SuggestionStatus.Pending)
            .ToListAsync(ct);
        if (rows.Count != ids.Count || ids.Count == 0)
        {
            return TypedResults.Conflict("A fila mudou. Confira de novo.");
        }

        if (actor.Role != UserRole.Owner && rows.Any(r => r.AuthorId == userId))
        {
            return TypedResults.Forbid();
        }

        var gameIds = rows.Select(r => r.GameId).Distinct().ToList();
        var games = await db.Games.Where(g => gameIds.Contains(g.Id)).ToListAsync(ct);

        foreach (var game in games)
        {
            var accepted = rows.Where(r => r.GameId == game.Id && seen.ContainsKey(r.Id)).ToList();
            var single = accepted
                .Where(r => r.Field is not (SuggestionField.PlatformAdd or SuggestionField.PlatformRemove))
                .ToList();

            if (single.GroupBy(r => r.Field).Any(g => g.Select(r => r.NewValue).Distinct().Count() > 1))
            {
                return TypedResults.BadRequest("Escolha um valor só para cada campo.");
            }

            // Quem aprova decidiu olhando um valor: se o jogo mudou desde então, não sobrescreve.
            if (single.Any(r => seen[r.Id] != GameCorrections.CurrentValue(r.Field, game)))
            {
                return TypedResults.Conflict("O jogo mudou depois que você abriu a fila. Confira de novo.");
            }

            try
            {
                GameCorrections.Apply(game, accepted, now);
            }
            catch (DomainException ex)
            {
                return TypedResults.BadRequest(ex.Message);
            }

            db.ModerationLog.Add(ModerationLogEntry.Create(
                actor.Username,
                $"{(accepted.Count > 0 ? "aprovou" : "recusou")} correções de {game.Title}",
                now));
        }

        rows.ForEach(r => r.Decide(seen.ContainsKey(r.Id), actor.Username, now));
        foreach (var group in rows.Where(r => r.AuthorId != userId).GroupBy(r => (r.AuthorId, r.GameId, r.Status)))
        {
            var approved = group.Key.Status == SuggestionStatus.Approved;
            var title = games.First(g => g.Id == group.Key.GameId).Title;
            db.Notifications.Add(Notification.Create(
                group.Key.AuthorId,
                userId,
                approved ? NotificationType.SuggestionApproved : NotificationType.SuggestionRejected,
                group.Key.GameId,
                now,
                $"{(approved ? "Aprovada" : "Recusada")} a sua correção de {title}."));
        }

        await db.SaveChangesAsync(ct);
        await StaffNotices.RefreshWaitingAsync(db, null, now, ct);
        await AbuseWatch.RefusedSuggestionsAsync(db, rows.Select(r => r.AuthorId).Distinct(), now, ct);
        return TypedResults.NoContent();
    }
}
