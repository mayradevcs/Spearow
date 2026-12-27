using Api.Endpoints;
using Api.Features.Staff;
using System.Security.Claims;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Friends;

/// <summary>
/// Atividades dos amigos aceitos nos últimos 14 dias, derivadas do estado atual da estante e das sessões.
/// </summary>
public static class GetFriendsFeed
{
    private const int MaxItems = 50;
    private static readonly TimeSpan Window = TimeSpan.FromDays(14);

    public const string AddedToWantToPlay = "AddedToWantToPlay";
    public const string LoggedSession = "LoggedSession";
    public const string CompletedGame = "CompletedGame";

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
        string? DlcCoverUrl = null);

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
        Guid? DlcId = null);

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

        var friendIds = await db.Friendships
            .AsNoTracking()
            .Where(f => f.Status == FriendshipStatus.Accepted &&
                        (f.RequesterId == userId || f.AddresseeId == userId))
            .Select(f => f.RequesterId == userId ? f.AddresseeId : f.RequesterId)
            .ToListAsync(ct);

        // Quem está silenciado some do feed enquanto durar.
        var silenced = Restrictions.SilencedIds(db, timeProvider.GetUtcNow());
        friendIds = await db.Users
            .AsNoTracking()
            .Where(u => friendIds.Contains(u.Id) && u.ShowActivityToFriends && !silenced.Contains(u.Id))
            .Select(u => u.Id)
            .ToListAsync(ct);

        if (friendIds.Count == 0)
        {
            return TypedResults.Ok(new Response([]));
        }

        var since = timeProvider.GetUtcNow() - Window;

        var sessions = await db.GameSessions
            .AsNoTracking()
            .Where(s => friendIds.Contains(s.UserId) && s.PlayedAt >= since)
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
                // Sessão sem run usa a plataforma em que a pessoa joga o título.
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

        // Ano de conclusão anterior à janela é cadastro de histórico, não novidade.
        var completions = await db.UserGames
            .AsNoTracking()
            .Where(ug => friendIds.Contains(ug.UserId))
            .SelectMany(
                ug => ug.Runs.Where(r => r.Status == GameStatus.Completed
                    && r.CompletedAtUtc >= since
                    && (r.CompletedYear == null || r.CompletedYear >= since.Year)),
                (ug, r) => new { r.Id, ug.UserId, ug.GameId, r.CompletedAtUtc, r.Platform })
            .OrderByDescending(x => x.CompletedAtUtc)
            .Take(MaxItems)
            .ToListAsync(ct);

        var wantToPlay = await db.UserGames
            .AsNoTracking()
            .Where(ug => friendIds.Contains(ug.UserId) && ug.Status == GameStatus.WantToPlay && ug.UpdatedAt >= since)
            .OrderByDescending(ug => ug.UpdatedAt)
            .Take(MaxItems)
            .Select(ug => new { ug.Id, ug.UserId, ug.GameId, ug.UpdatedAt })
            .ToListAsync(ct);

        var events = sessions
            .Select(x => new Event(x.Id, x.UserId, x.GameId, LoggedSession, x.PlayedAt, x.Platform ?? string.Empty, x.DurationMinutes, x.CheckpointNote, x.DlcId))
            .Concat(completions.Select(x => new Event(x.Id, x.UserId, x.GameId, CompletedGame, x.CompletedAtUtc!.Value, x.Platform)))
            .Concat(wantToPlay.Select(x => new Event(x.Id, x.UserId, x.GameId, AddedToWantToPlay, x.UpdatedAt, string.Empty)))
            .OrderByDescending(e => e.OccurredAtUtc)
            .Take(MaxItems)
            .ToList();

        var userIds = events.Select(e => e.UserId).Distinct().ToList();
        var users = await db.Users
            .AsNoTracking()
            .Where(u => userIds.Contains(u.Id))
            .Select(u => new { u.Id, u.DisplayName, u.Username, u.AvatarUrl })
            .ToDictionaryAsync(u => u.Id, ct);

        var gameIds = events.Select(e => e.GameId).Distinct().ToList();
        var games = await db.Games
            .AsNoTracking()
            .Where(g => gameIds.Contains(g.Id))
            .Select(g => new { g.Id, g.Title, g.CoverUrl })
            .ToDictionaryAsync(g => g.Id, ct);

        var dlcIds = events.Select(e => e.DlcId).OfType<Guid>().Distinct().ToList();
        var dlcs = await db.Dlcs
            .AsNoTracking()
            .Where(d => dlcIds.Contains(d.Id))
            .Select(d => new { d.Id, d.Name, d.CoverUrl })
            .ToDictionaryAsync(d => d.Id, ct);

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
                    dlc?.CoverUrl);
            })
            .ToList();

        return TypedResults.Ok(new Response(items));
    }
}
