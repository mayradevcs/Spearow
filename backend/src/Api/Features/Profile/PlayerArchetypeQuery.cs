using Domain.Enums;
using Domain.Services;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Profile;

internal static class PlayerArchetypeQuery
{
    public static async Task<PlayerArchetypeSummary> ComputeForUserAsync(
        AppDbContext db,
        Guid userId,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var now = timeProvider.GetUtcNow();

        var userGames = await db.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == userId)
            .Join(
                db.Games.AsNoTracking(),
                ug => ug.GameId,
                g => g.Id,
                (ug, g) => new
                {
                    UserGameId = ug.Id,
                    ug.GameId,
                    ug.Status,
                    ug.Platform,
                    ug.PlayedPlatform,
                    g.Title,
                    g.CoverUrl,
                    g.Slug,
                    g.ReleaseYear,
                    g.Genres,
                    g.Themes,
                    g.MainStoryMinutes,
                    g.FranchiseName
                })
            .ToListAsync(ct);

        var userGameIds = userGames.Select(x => x.UserGameId).Distinct().ToList();

        var runRows = await db.CampaignRuns
            .AsNoTracking()
            .Where(r => userGameIds.Contains(r.UserGameId))
            .Select(r => new
            {
                r.Id,
                r.UserGameId,
                Input = new ArchetypeRunInput(
                    r.Platform,
                    r.Status,
                    r.CompletionTier,
                    r.CompletedYear,
                    r.IsReplay,
                    r.CompletedAtUtc)
            })
            .ToListAsync(ct);

        var runsByUserGameId = runRows
            .GroupBy(x => x.UserGameId)
            .ToDictionary(g => g.Key, g => (IReadOnlyList<ArchetypeRunInput>)[.. g.Select(x => x.Input)]);

        var playingRunIds = runRows
            .Where(x => x.Input.Status == GameStatus.Playing)
            .Select(x => x.Id)
            .ToHashSet();

        var sessionsByGameId = (await db.GameSessions
            .AsNoTracking()
            .Where(s => s.UserId == userId)
            .Select(s => new { s.GameId, s.CampaignRunId, s.PlayedAt })
            .ToListAsync(ct))
            .ToLookup(s => s.GameId);

        var inputs = userGames.Select(ug =>
        {
            var runs = runsByUserGameId.TryGetValue(ug.UserGameId, out var found) ? found : [];
            var sessions = sessionsByGameId[ug.GameId]
                .Where(s => runs.Count <= 1 || (s.CampaignRunId is { } runId && playingRunIds.Contains(runId)))
                .ToList();
            return new ArchetypeGameInput(
                GameId: ug.GameId,
                Slug: ug.Slug,
                CurrentStatus: ug.Status,
                ReleaseYear: ug.ReleaseYear,
                Genres: ug.Genres,
                Themes: ug.Themes,
                MainStoryMinutes: ug.MainStoryMinutes,
                Runs: runs,
                SessionCount: sessions.Count,
                LastSessionAtUtc: sessions.Max(s => (DateTimeOffset?)s.PlayedAt),
                Keywords: null,
                Franchise: ug.FranchiseName,
                Title: ug.Title,
                CoverUrl: ug.CoverUrl,
                Platform: ug.PlayedPlatform ?? ug.Platform);
        }).ToList();

        var profile = await LoadProfileAsync(db, userId, inputs, ct);

        return PlayerArchetypeCalculator.Calculate(inputs, now, profile);
    }

    private static async Task<ArchetypeProfileInput?> LoadProfileAsync(
        AppDbContext db,
        Guid userId,
        IReadOnlyList<ArchetypeGameInput> shelf,
        CancellationToken ct)
    {
        var user = await db.Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new
            {
                u.FavoriteGameId,
                u.GuiltyPleasureGameId,
                u.FavoriteFranchiseName,
                u.FavoritePlatform,
                u.OwnedPlatforms
            })
            .FirstOrDefaultAsync(ct);
        if (user is null)
        {
            return null;
        }

        var favoriteIds = new[] { user.FavoriteGameId, user.GuiltyPleasureGameId }
            .OfType<Guid>()
            .ToList();
        var favorites = (await db.Games
            .AsNoTracking()
            .Where(g => favoriteIds.Contains(g.Id))
            .Select(g => new
            {
                g.Id,
                g.Slug,
                g.ReleaseYear,
                g.Genres,
                g.Themes,
                g.FranchiseName,
                g.Title,
                g.CoverUrl
            })
            .ToListAsync(ct))
            .Select(g => shelf.FirstOrDefault(s => s.GameId == g.Id) ?? new ArchetypeGameInput(
                GameId: g.Id,
                Slug: g.Slug,
                CurrentStatus: GameStatus.WantToPlay,
                ReleaseYear: g.ReleaseYear,
                Genres: g.Genres,
                Themes: g.Themes,
                MainStoryMinutes: null,
                Runs: [],
                Franchise: g.FranchiseName,
                Title: g.Title,
                CoverUrl: g.CoverUrl))
            .ToList();

        IReadOnlyList<string> platforms = user.OwnedPlatforms.Count > 0
            ? user.OwnedPlatforms
            : user.FavoritePlatform is { } favoritePlatform ? [favoritePlatform] : [];

        return new ArchetypeProfileInput(favorites, user.FavoriteFranchiseName, platforms);
    }
}
