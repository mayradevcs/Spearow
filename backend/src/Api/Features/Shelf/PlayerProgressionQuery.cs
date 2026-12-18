using Domain.Services;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

internal static class PlayerProgressionQuery
{
    public static async Task<PlayerProgressionSummary> ComputeForUserAsync(
        AppDbContext db,
        Guid userId,
        CancellationToken ct)
    {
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
                    g.Genres,
                    g.MainStoryMinutes,
                    g.ExplorerMinutes,
                    g.CompletionistMinutes
                })
            .ToListAsync(ct);

        if (userGames.Count == 0)
        {
            return PlayerProgressionCalculator.Calculate([]);
        }

        var userGameIds = userGames.Select(x => x.UserGameId).Distinct().ToList();
        var runsByUserGameId = (await db.CampaignRuns
            .AsNoTracking()
            .Where(r => userGameIds.Contains(r.UserGameId))
            .Select(r => new
            {
                r.UserGameId,
                Input = new CompletedRunInput(
                    r.Platform,
                    r.Status,
                    r.CompletionTier,
                    r.CompletedYear,
                    r.CreatedAtUtc,
                    r.CompletedAtUtc)
            })
            .ToListAsync(ct))
            .GroupBy(x => x.UserGameId)
            .ToDictionary(g => g.Key, g => (IReadOnlyList<CompletedRunInput>)g.Select(x => x.Input).ToList());

        return PlayerProgressionCalculator.Calculate(
            userGames.Select(ug => new GameProgressionInput(
                ug.GameId,
                ug.Genres,
                ug.MainStoryMinutes,
                ug.ExplorerMinutes,
                ug.CompletionistMinutes,
                runsByUserGameId.TryGetValue(ug.UserGameId, out var runs) ? runs : [])));
    }
}
