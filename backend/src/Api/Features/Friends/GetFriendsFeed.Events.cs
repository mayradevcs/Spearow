using Api.Features.Staff;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Friends;

public static partial class GetFriendsFeed
{
    private static async Task<List<Event>> LoadEventsAsync(
        AppDbContext db,
        Guid userId,
        List<Guid> peopleIds,
        List<Guid> reacted,
        DateTimeOffset since,
        CancellationToken ct)
    {
        var sessions = await db.GameSessions
            .AsNoTracking()
            .Where(s => peopleIds.Contains(s.UserId) && s.PlayedAt >= since && (s.UserId != userId || reacted.Contains(s.Id)))
            .OrderByDescending(s => s.PlayedAt)
            .Take(MaxItems)
            .Select(s => new
            {
                s.Id,
                s.UserId,
                s.GameId,
                s.PlayedAt,
                s.DurationMinutes,
                s.CheckpointNote,
                s.DlcId,
                Platform = db.UserGames
                    .Where(ug => ug.UserId == s.UserId && ug.GameId == s.GameId)
                    .SelectMany(ug => ug.Runs)
                    .Where(r => r.Id == s.CampaignRunId)
                    .Select(r => r.Platform)
                    .FirstOrDefault()
                    ?? db.UserGames
                        .Where(ug => ug.UserId == s.UserId && ug.GameId == s.GameId)
                        .Select(ug => ug.PlayedPlatform ?? ug.Platform)
                        .FirstOrDefault()
            })
            .ToListAsync(ct);

        var completions = await db.UserGames
            .AsNoTracking()
            .Where(ug => peopleIds.Contains(ug.UserId))
            .SelectMany(
                ug => ug.Runs.Where(r => r.Status == GameStatus.Completed
                    && r.CompletedAtUtc >= since
                    && (r.CompletedYear == null || r.CompletedYear >= since.Year)),
                (ug, r) => new { r.Id, ug.UserId, ug.GameId, r.CompletedAtUtc, r.Platform, r.CompletionTier })
            .Where(x => x.UserId != userId || reacted.Contains(x.Id))
            .OrderByDescending(x => x.CompletedAtUtc)
            .Take(MaxItems)
            .ToListAsync(ct);

        var wantToPlay = await db.UserGames
            .AsNoTracking()
            .Where(ug => peopleIds.Contains(ug.UserId) && ug.Status == GameStatus.WantToPlay && ug.UpdatedAt >= since
                && (ug.UserId != userId || reacted.Contains(ug.Id)))
            .OrderByDescending(ug => ug.UpdatedAt)
            .Take(MaxItems)
            .Select(ug => new { ug.Id, ug.UserId, ug.GameId, ug.UpdatedAt })
            .ToListAsync(ct);

        var started = await db.UserGames
            .AsNoTracking()
            .Where(ug => peopleIds.Contains(ug.UserId))
            .SelectMany(
                ug => ug.Runs.Where(r => r.Status != GameStatus.WantToPlay && r.StartedAtUtc >= since),
                (ug, r) => new { r.Id, ug.UserId, ug.GameId, r.StartedAtUtc, r.Platform })
            .Where(x => x.UserId != userId || reacted.Contains(x.Id))
            .OrderByDescending(x => x.StartedAtUtc)
            .Take(MaxItems)
            .ToListAsync(ct);

        var paused = await db.UserGames
            .AsNoTracking()
            .Where(ug => peopleIds.Contains(ug.UserId)
                && (ug.UserId != userId || reacted.Contains(ug.Id))
                && ug.Status == GameStatus.Paused
                && ug.PauseNoteAt >= since
                && ug.LastCheckpointNote != null)
            .OrderByDescending(ug => ug.PauseNoteAt)
            .Take(MaxItems)
            .Select(ug => new { ug.Id, ug.UserId, ug.GameId, ug.PauseNoteAt, ug.LastCheckpointNote, Platform = ug.PlayedPlatform ?? ug.Platform })
            .ToListAsync(ct);

        var recent = sessions
            .Select(x => new Event(x.Id, x.UserId, x.GameId, LoggedSession, x.PlayedAt, x.Platform ?? string.Empty, x.DurationMinutes, x.CheckpointNote, x.DlcId))
            .Concat(completions.Select(x => new Event(x.Id, x.UserId, x.GameId, CompletedGame, x.CompletedAtUtc!.Value, x.Platform, CompletionTier: x.CompletionTier)))
            .Concat(started.Select(x => new Event(x.Id, x.UserId, x.GameId, StartedGame, x.StartedAtUtc!.Value, x.Platform)))
            .Concat(paused.Select(x => new Event(x.Id, x.UserId, x.GameId, PausedGame, x.PauseNoteAt!.Value, x.Platform, CheckpointNote: x.LastCheckpointNote)))
            .Concat(wantToPlay.Select(x => new Event(x.Id, x.UserId, x.GameId, AddedToWantToPlay, x.UpdatedAt, string.Empty)))
            .OrderByDescending(e => e.OccurredAtUtc)
            .ToList();
        bool IsExtra(Event e) => e.UserId == userId || e.Action is StartedGame or PausedGame;
        var events = recent.Where(e => !IsExtra(e)).Take(MaxItems)
            .Concat(recent.Where(IsExtra).Take(MaxItems))
            .OrderByDescending(e => e.OccurredAtUtc)
            .ToList();

        return events;
    }

    private static IQueryable<Guid> AcceptedFriendIds(AppDbContext db, Guid userId) =>
        db.Friendships
            .AsNoTracking()
            .Where(f => f.Status == FriendshipStatus.Accepted &&
                        (f.RequesterId == userId || f.AddresseeId == userId))
            .Select(f => f.RequesterId == userId ? f.AddresseeId : f.RequesterId);

    public static async Task<List<Guid>> VisibleFriendIdsAsync(AppDbContext db, Guid userId, DateTimeOffset now, CancellationToken ct)
    {
        var friendIds = await AcceptedFriendIds(db, userId).ToListAsync(ct);
        var silenced = Restrictions.SilencedIds(db, now);
        return await db.Users
            .AsNoTracking()
            .Where(u => friendIds.Contains(u.Id) && u.ShowActivityToFriends && !silenced.Contains(u.Id))
            .Select(u => u.Id)
            .ToListAsync(ct);
    }
}
