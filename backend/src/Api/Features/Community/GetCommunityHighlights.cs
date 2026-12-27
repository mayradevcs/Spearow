using Api.Features.Games;
using Api.Features.Staff;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Community;

/// <summary>Destaques do Início: os mais jogados pela comunidade e os números do jogo do momento.</summary>
public static class GetCommunityHighlights
{
    private const int TopCount = 3;
    private const int MinimumPlayers = 2;
    private const int NamesShown = 2;
    private static readonly TimeSpan TopWindow = TimeSpan.FromDays(30);

    /// <summary>Mesmo prazo do "Jogando Agora" do perfil.</summary>
    private static readonly TimeSpan PlayingNowWindow = TimeSpan.FromDays(14);

    public sealed record TopGame(
        Guid GameId,
        string Title,
        string? CoverUrl,
        int PlayerCount,
        int PlayingNowCount,
        IReadOnlyList<string> PlayingNowNames);

    public sealed record FeaturedNumbers(int PlayingNow, int Completed, int WantToPlay);

    /// <summary>Sem arte, o site usa a que vem com ele.</summary>
    public sealed record FeaturedGame(int IgdbId, string Title, string? ArtUrl);

    public sealed record Response(IReadOnlyList<TopGame> TopGames, FeaturedGame Game, FeaturedNumbers Featured);

    private static readonly FeaturedGame DefaultGame = new(0, "Grand Theft Auto VI", null);

    private sealed record Player(Guid UserId, Guid GameId, DateTimeOffset At);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapGet("/community/highlights", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-read");
    }

    public static async Task<Ok<Response>> HandleAsync(
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var now = timeProvider.GetUtcNow();
        var topSince = now - TopWindow;

        var recentPlayers = await db.GameSessions
            .AsNoTracking()
            .Where(s => s.PlayedAt >= topSince)
            .Select(s => new { s.GameId, s.UserId })
            .Distinct()
            .ToListAsync(ct);

        var top = recentPlayers
            .GroupBy(p => p.GameId)
            .Select(g => new { GameId = g.Key, Players = g.Count() })
            .Where(g => g.Players >= MinimumPlayers)
            .OrderByDescending(g => g.Players)
            .ThenBy(g => g.GameId)
            .Take(TopCount)
            .ToList();

        var chosen = await db.HomeHighlights
            .AsNoTracking()
            .Join(db.Games.AsNoTracking(), h => h.GameId, g => g.Id, (h, g) => new { g.Id, g.IgdbId, g.Title, h.ArtUrl })
            .FirstOrDefaultAsync(ct);
        var featured = chosen is null
            ? DefaultGame
            : new FeaturedGame(chosen.IgdbId.ToIgdbInt(), chosen.Title, chosen.ArtUrl);
        List<Guid> featuredIds = chosen is null
            ? await db.Games.AsNoTracking().Where(g => g.Title == DefaultGame.Title).Select(g => g.Id).ToListAsync(ct)
            : [chosen.Id];

        var topIds = top.Select(t => t.GameId).ToList();
        var playingNow = await LoadPlayingNowAsync(db, [.. topIds, .. featuredIds], now - PlayingNowWindow, ct);

        var games = await db.Games
            .AsNoTracking()
            .Where(g => topIds.Contains(g.Id))
            .Select(g => new { g.Id, g.Title, g.CoverUrl })
            .ToDictionaryAsync(g => g.Id, ct);

        // Só aparece pelo nome quem tem perfil público e não escondeu a atividade; os demais só contam.
        var playerIds = playingNow.Where(p => topIds.Contains(p.GameId)).Select(p => p.UserId).Distinct().ToList();
        var names = await db.Users
            .AsNoTracking()
            .Where(u => playerIds.Contains(u.Id) && u.IsProfilePublic && u.ShowActivityToFriends
                && !Restrictions.SilencedIds(db, now).Contains(u.Id))
            .Select(u => new { u.Id, u.DisplayName })
            .ToDictionaryAsync(u => u.Id, u => u.DisplayName, ct);

        var topGames = top
            .Select(t =>
            {
                var playing = playingNow.Where(p => p.GameId == t.GameId).OrderByDescending(p => p.At).ToList();
                var game = games[t.GameId];
                return new TopGame(
                    game.Id,
                    game.Title,
                    string.IsNullOrWhiteSpace(game.CoverUrl) ? null : game.CoverUrl,
                    t.Players,
                    playing.Count,
                    playing.Where(p => names.ContainsKey(p.UserId)).Take(NamesShown).Select(p => names[p.UserId]).ToList());
            })
            .ToList();

        var featuredNumbers = await CountFeaturedAsync(db, featuredIds, playingNow, ct);

        return TypedResults.Ok(new Response(topGames, featured, featuredNumbers));
    }

    /// <summary>Quem está na lista Jogando e mexeu no jogo ou registrou jogatina dentro do prazo.</summary>
    private static async Task<List<Player>> LoadPlayingNowAsync(
        AppDbContext db,
        List<Guid> gameIds,
        DateTimeOffset since,
        CancellationToken ct)
    {
        if (gameIds.Count == 0)
        {
            return [];
        }

        var entries = await db.UserGames
            .AsNoTracking()
            .Where(ug => gameIds.Contains(ug.GameId) && ug.Status == GameStatus.Playing)
            .Select(ug => new Player(ug.UserId, ug.GameId, ug.UpdatedAt))
            .ToListAsync(ct);

        var sessions = await db.GameSessions
            .AsNoTracking()
            .Where(s => gameIds.Contains(s.GameId) && s.PlayedAt >= since)
            .Select(s => new Player(s.UserId, s.GameId, s.PlayedAt))
            .ToListAsync(ct);

        var lastSession = sessions
            .GroupBy(s => (s.UserId, s.GameId))
            .ToDictionary(g => g.Key, g => g.Max(s => s.At));

        return entries
            .Select(e => lastSession.TryGetValue((e.UserId, e.GameId), out var at) && at > e.At ? e with { At = at } : e)
            .Where(e => e.At >= since)
            .ToList();
    }

    private static async Task<FeaturedNumbers> CountFeaturedAsync(
        AppDbContext db,
        List<Guid> featuredIds,
        List<Player> playingNow,
        CancellationToken ct)
    {
        if (featuredIds.Count == 0)
        {
            return new FeaturedNumbers(0, 0, 0);
        }

        var entries = db.UserGames.AsNoTracking().Where(ug => featuredIds.Contains(ug.GameId));

        var completed = await entries
            .Where(ug => ug.Status == GameStatus.Completed || ug.Runs.Any(r => r.Status == GameStatus.Completed))
            .Select(ug => ug.UserId)
            .Distinct()
            .CountAsync(ct);

        var wantToPlay = await entries
            .Where(ug => ug.Status == GameStatus.WantToPlay)
            .Select(ug => ug.UserId)
            .Distinct()
            .CountAsync(ct);

        var playing = playingNow.Where(p => featuredIds.Contains(p.GameId)).Select(p => p.UserId).Distinct().Count();

        return new FeaturedNumbers(playing, completed, wantToPlay);
    }
}
