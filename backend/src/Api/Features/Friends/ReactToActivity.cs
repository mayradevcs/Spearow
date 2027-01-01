using System.Security.Claims;
using Api.Endpoints;
using Api.Features.Staff;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Friends;

public static class ReactToActivity
{
    private static readonly Dictionary<string, string> Reactions = new()
    {
        ["gg"] = "GG", ["ez"] = "EZ", ["absolute-game"] = "Absolute game", ["duvido"] = "Duvido!",
        ["mentira"] = "Mentira!", ["vai-nada"] = "Vai nada", ["rage-quit"] = "Rage quit",
        ["skill-issue"] = "Skill issue", ["nem-tentou"] = "Nem tentou", ["no-life"] = "No life",
        ["vai-dormir"] = "Vai dormir", ["nem-sai-de-casa"] = "Nem sai de casa", ["dropa"] = "Dropa",
        ["apenas-nao"] = "Apenas não", ["ja-era-tua-vida"] = "Já era tua vida",
        ["no-easy-ate-eu"] = "No easy até eu", ["chad-gamer"] = "Chad gamer",
        ["mais-um-pro-backlog"] = "Mais um pro backlog", ["obsessed"] = "Obsessed",
        ["melhor-q-vc"] = "Melhor q vc", ["f"] = "F", ["cade-a-platina"] = "Cadê a platina?",
        ["carteira-de-trabalho"] = "Carteira de trabalho"
    };

    private sealed record Target(Guid OwnerId, Guid GameId);

    public sealed record Request(Guid ActivityId, string Action, string? Reaction);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPut("/friends/feed/reactions", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
    }

    private static async Task<Results<NoContent, BadRequest<string>, NotFound>> HandleAsync(
        Request request,
        ClaimsPrincipal principal,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(principal);
        var now = timeProvider.GetUtcNow();
        var existing = await db.FeedReactions.FirstOrDefaultAsync(
            r => r.UserId == userId && r.ActivityId == request.ActivityId && r.Action == request.Action, ct);

        if (request.Reaction is null)
        {
            if (existing is not null)
            {
                db.FeedReactions.Remove(existing);
                await db.SaveChangesAsync(ct);
                await SyncNoticeAsync(db, request.ActivityId, request.Action, isNewReaction: false, now, ct);
            }

            return TypedResults.NoContent();
        }

        if (!Reactions.ContainsKey(request.Reaction)) return TypedResults.BadRequest("Reação inválida.");
        if (await Restrictions.SilencedUntilAsync(db, userId, now, ct) is { } until)
        {
            return TypedResults.BadRequest(Restrictions.SilencedMessage(until));
        }

        var target = await TargetAsync(db, request.ActivityId, request.Action, ct);
        var friendIds = await GetFriendsFeed.VisibleFriendIdsAsync(db, userId, now, ct);
        if (target is null || !friendIds.Contains(target.OwnerId)) return TypedResults.NotFound();

        var isNewReaction = existing is null;
        if (existing is null)
        {
            db.FeedReactions.Add(FeedReaction.Create(userId, request.ActivityId, request.Action, request.Reaction, now));
        }
        else
        {
            existing.Change(request.Reaction);
        }

        await db.SaveChangesAsync(ct);
        await SyncNoticeAsync(db, request.ActivityId, request.Action, isNewReaction, now, ct);
        return TypedResults.NoContent();
    }

    internal static async Task SyncNoticeAsync(
        AppDbContext db,
        Guid activityId,
        string action,
        bool isNewReaction,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var latest = await db.FeedReactions.AsNoTracking()
            .Where(r => r.ActivityId == activityId && r.Action == action)
            .OrderByDescending(r => r.CreatedAtUtc)
            .Select(r => new { r.UserId, r.Reaction })
            .ToListAsync(ct);
        if (latest.Count == 0 || await TargetAsync(db, activityId, action, ct) is not { } target) return;

        var notice = await db.Notifications.FirstOrDefaultAsync(n => n.RecipientUserId == target.OwnerId
            && n.Type == NotificationType.ActivityReaction
            && n.ReferenceId == activityId
            && n.ReferenceKind == action, ct);
        var wanted = await db.Users.AsNoTracking()
            .Where(u => u.Id == target.OwnerId)
            .Select(u => u.NotifyReactions)
            .FirstOrDefaultAsync(ct);
        if (notice is null && (!isNewReaction || !wanted)) return;

        var title = await db.Games.AsNoTracking().Where(g => g.Id == target.GameId).Select(g => g.Title).FirstAsync(ct);
        var deed = action switch
        {
            GetFriendsFeed.CompletedGame => "zerou",
            GetFriendsFeed.StartedGame => "começou",
            GetFriendsFeed.PausedGame => "pausou",
            GetFriendsFeed.AddedToWantToPlay => "quis jogar",
            _ => "jogou"
        };
        var message = latest.Count == 1
            ? $"reagiu “{Reactions[latest[0].Reaction]}” quando você {deed} {title}."
            : $"e mais {latest.Count - 1} reagiram quando você {deed} {title}.";

        if (notice is null)
        {
            db.Notifications.Add(Notification.Create(target.OwnerId, latest[0].UserId,
                NotificationType.ActivityReaction, activityId, now, message, action));
        }
        else
        {
            notice.Rewrite(latest[0].UserId, message);
            if (isNewReaction && wanted) notice.Resurface(now);
        }

        await db.SaveChangesAsync(ct);
    }

    private static Task<Target?> TargetAsync(AppDbContext db, Guid activityId, string action, CancellationToken ct) =>
        action switch
        {
            GetFriendsFeed.LoggedSession => db.GameSessions.AsNoTracking()
                .Where(s => s.Id == activityId)
                .Select(s => new Target(s.UserId, s.GameId))
                .FirstOrDefaultAsync(ct),
            GetFriendsFeed.CompletedGame => db.UserGames.AsNoTracking()
                .Where(ug => ug.Runs.Any(r => r.Id == activityId && r.Status == GameStatus.Completed))
                .Select(ug => new Target(ug.UserId, ug.GameId))
                .FirstOrDefaultAsync(ct),
            GetFriendsFeed.StartedGame => db.UserGames.AsNoTracking()
                .Where(ug => ug.Runs.Any(r => r.Id == activityId
                    && r.Status != GameStatus.WantToPlay
                    && r.StartedAtUtc != null))
                .Select(ug => new Target(ug.UserId, ug.GameId))
                .FirstOrDefaultAsync(ct),
            GetFriendsFeed.AddedToWantToPlay => db.UserGames.AsNoTracking()
                .Where(ug => ug.Id == activityId && ug.Status == GameStatus.WantToPlay)
                .Select(ug => new Target(ug.UserId, ug.GameId))
                .FirstOrDefaultAsync(ct),
            GetFriendsFeed.PausedGame => db.UserGames.AsNoTracking()
                .Where(ug => ug.Id == activityId
                    && ug.Status == GameStatus.Paused
                    && ug.PauseNoteAt != null
                    && ug.LastCheckpointNote != null)
                .Select(ug => new Target(ug.UserId, ug.GameId))
                .FirstOrDefaultAsync(ct),
            _ => Task.FromResult<Target?>(null)
        };
}
