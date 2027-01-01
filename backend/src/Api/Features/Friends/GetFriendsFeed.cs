using Api.Endpoints;
using Api.Features.Staff;
using System.Security.Claims;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Friends;

public static partial class GetFriendsFeed
{
    private const int MaxItems = 50;
    private static readonly TimeSpan Window = TimeSpan.FromDays(14);

    public const string AddedToWantToPlay = "AddedToWantToPlay";
    public const string LoggedSession = "LoggedSession";
    public const string CompletedGame = "CompletedGame";
    public const string StartedGame = "StartedGame";
    public const string PausedGame = "PausedGame";

    public sealed record Person(Guid UserId, string DisplayName, string? AvatarUrl, bool IsViewer);

    public sealed record Activity(
        Guid Id,
        Guid UserId,
        string DisplayName,
        string Username,
        string? AvatarUrl,
        Guid GameId,
        string GameTitle,
        string? CoverUrl,
        string Action,
        DateTimeOffset OccurredAtUtc,
        string Platform,
        int? DurationMinutes,
        string? CheckpointNote,
        string? DlcName = null,
        string? DlcCoverUrl = null,
        string? CompletionTier = null,
        IReadOnlyList<Person>? Also = null,
        IReadOnlyList<Reaction>? Reactions = null,
        bool IsViewer = false);

    public sealed record Reaction(Guid UserId, string DisplayName, bool IsViewer, string Key);

    public sealed record Response(IReadOnlyList<Activity> Items);

    private sealed record Event(
        Guid Id,
        Guid UserId,
        Guid GameId,
        string Action,
        DateTimeOffset OccurredAtUtc,
        string Platform,
        int? DurationMinutes = null,
        string? CheckpointNote = null,
        Guid? DlcId = null,
        CompletionTier? CompletionTier = null);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapGet("/friends/feed", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-read");
    }

    public static async Task<Ok<Response>> HandleAsync(
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);
        var now = timeProvider.GetUtcNow();
        var friendIds = await VisibleFriendIdsAsync(db, userId, now, ct);
        var silenced = Restrictions.SilencedIds(db, now);
        var reactorIds = await AcceptedFriendIds(db, userId).Where(id => !silenced.Contains(id)).ToListAsync(ct);

        if (reactorIds.Count == 0 && friendIds.Count == 0)
        {
            return TypedResults.Ok(new Response([]));
        }

        var since = now - Window;
        var reacted = await db.FeedReactions
            .AsNoTracking()
            .Where(r => reactorIds.Contains(r.UserId) && r.CreatedAtUtc >= since)
            .Select(r => r.ActivityId)
            .Distinct()
            .ToListAsync(ct);
        List<Guid> peopleIds = [.. friendIds, userId];

        var events = await LoadEventsAsync(db, userId, peopleIds, reacted, since, ct);

        List<Guid> knownIds = [.. peopleIds.Union(reactorIds)];
        var users = await db.Users
            .AsNoTracking()
            .Where(u => knownIds.Contains(u.Id))
            .Select(u => new { u.Id, u.DisplayName, u.Username, u.AvatarUrl })
            .ToDictionaryAsync(u => u.Id, ct);

        var gameIds = events.Select(e => e.GameId).Distinct().ToList();
        var games = await db.Games
            .AsNoTracking()
            .Where(g => gameIds.Contains(g.Id))
            .Select(g => new { g.Id, g.Title, g.CoverUrl })
            .ToDictionaryAsync(g => g.Id, ct);

        var owned = await db.UserGames
            .AsNoTracking()
            .Where(ug => peopleIds.Contains(ug.UserId) && gameIds.Contains(ug.GameId))
            .Select(ug => new
            {
                ug.UserId,
                ug.GameId,
                Wants = ug.Status == GameStatus.WantToPlay,
                Completed = ug.Runs.Any(r => r.Status == GameStatus.Completed)
            })
            .ToListAsync(ct);
        var wanting = owned.Where(x => x.Wants).ToLookup(x => x.GameId, x => x.UserId);
        var completers = owned.Where(x => x.Completed).ToLookup(x => x.GameId, x => x.UserId);

        List<Person>? Also(Event e)
        {
            var matches = e.Action switch
            {
                CompletedGame => completers[e.GameId],
                AddedToWantToPlay => wanting[e.GameId],
                _ => []
            };
            var people = matches
                .Where(id => id != e.UserId)
                .Select(id => new Person(id, users[id].DisplayName, users[id].AvatarUrl, id == userId))
                .OrderByDescending(p => p.IsViewer)
                .ThenBy(p => p.DisplayName, StringComparer.OrdinalIgnoreCase)
                .ToList();
            return people.Count == 0 ? null : people;
        }

        var dlcIds = events.Select(e => e.DlcId).OfType<Guid>().Distinct().ToList();
        var dlcs = await db.Dlcs
            .AsNoTracking()
            .Where(d => dlcIds.Contains(d.Id))
            .Select(d => new { d.Id, d.Name, d.CoverUrl })
            .ToDictionaryAsync(d => d.Id, ct);

        var activityIds = events.Select(e => e.Id).Distinct().ToList();
        var ownIds = events.Where(e => e.UserId == userId).Select(e => e.Id).ToHashSet();
        var reactions = (await db.FeedReactions
                .AsNoTracking()
                .Where(r => activityIds.Contains(r.ActivityId) && knownIds.Contains(r.UserId))
                .OrderBy(r => r.CreatedAtUtc)
                .Select(r => new { r.ActivityId, r.Action, r.UserId, r.Reaction })
                .ToListAsync(ct))
            .Where(r => peopleIds.Contains(r.UserId) || ownIds.Contains(r.ActivityId))
            .ToLookup(
                r => (r.ActivityId, r.Action),
                r => new Reaction(r.UserId, users[r.UserId].DisplayName, r.UserId == userId, r.Reaction));

        var items = events
            .Select(e =>
            {
                var friend = users[e.UserId];
                var game = games[e.GameId];
                var dlc = e.DlcId is { } dlcId ? dlcs.GetValueOrDefault(dlcId) : null;
                return new Activity(
                    e.Id,
                    friend.Id,
                    friend.DisplayName,
                    friend.Username,
                    friend.AvatarUrl,
                    game.Id,
                    game.Title,
                    string.IsNullOrWhiteSpace(game.CoverUrl) ? null : game.CoverUrl,
                    e.Action,
                    e.OccurredAtUtc.ToUniversalTime(),
                    e.Platform,
                    e.DurationMinutes,
                    e.CheckpointNote,
                    dlc?.Name,
                    dlc?.CoverUrl,
                    e.CompletionTier?.ToString(),
                    Also(e),
                    reactions[(e.Id, e.Action)].ToList() is { Count: > 0 } found ? found : null,
                    e.UserId == userId);
            })
            .Where(a => !a.IsViewer || a.Reactions is not null)
            .ToList();

        return TypedResults.Ok(new Response(items));
    }
}
