using System.Security.Claims;
using Application.Contracts;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Games;

public static partial class SearchGames
{
    private static async Task<IReadOnlyList<CatalogGameDto>> EnrichUserRunsAsync(
        IReadOnlyList<CatalogGameDto> items,
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct)
    {
        if (items.Count == 0)
        {
            return items;
        }

        var rawUserId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(rawUserId, out var userId))
        {
            return WithEmptyRuns(items);
        }

        var igdbIds = items
            .Where(i => i.IgdbId > 0)
            .Select(i => (long)i.IgdbId)
            .Distinct()
            .ToList();

        if (igdbIds.Count == 0)
        {
            return WithEmptyRuns(items);
        }

        var userGames = await db.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == userId)
            .Join(
                db.Games.AsNoTracking().Where(g => g.IgdbId <= int.MaxValue && igdbIds.Contains(g.IgdbId)),
                ug => ug.GameId,
                g => g.Id,
                (ug, g) => new { UserGameId = ug.Id, IgdbId = (int)g.IgdbId })
            .ToListAsync(ct);

        if (userGames.Count == 0)
        {
            return WithEmptyRuns(items);
        }

        var userGameIds = userGames.Select(x => x.UserGameId).Distinct().ToList();
        var runsByUserGameId = (await db.CampaignRuns
            .AsNoTracking()
            .Where(r => userGameIds.Contains(r.UserGameId))
            .OrderBy(r => r.CreatedAtUtc)
            .ThenBy(r => r.Id)
            .Select(r => new
            {
                r.UserGameId,
                Dto = new CampaignRunDto(
                    r.Id,
                    r.Platform,
                    r.Status,
                    r.CompletionTier,
                    r.CompletedYear,
                    r.IsReplay,
                    r.CreatedAtUtc,
                    r.CompletedAtUtc)
            })
            .ToListAsync(ct))
            .GroupBy(x => x.UserGameId)
            .ToDictionary(g => g.Key, g => (IReadOnlyList<CampaignRunDto>)g.Select(x => x.Dto).ToList());

        var byIgdb = userGames
            .DistinctBy(x => x.IgdbId)
            .ToDictionary(
                x => x.IgdbId,
                x => (
                    x.UserGameId,
                    Runs: runsByUserGameId.TryGetValue(x.UserGameId, out var r) ? r : []));

        return items
            .Select(item =>
            {
                if (item.IgdbId <= 0 || !byIgdb.TryGetValue(item.IgdbId, out var match))
                {
                    return item with
                    {
                        Runs = [],
                        RegisteredPlatforms = []
                    };
                }

                var registeredPlatforms = match.Runs
                    .Select(r => r.Platform)
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();

                return item with
                {
                    UserGameId = match.UserGameId,
                    Runs = match.Runs,
                    RegisteredPlatforms = registeredPlatforms
                };
            })
            .ToList();
    }

    private static List<CatalogGameDto> WithEmptyRuns(IReadOnlyList<CatalogGameDto> items) =>
        items
            .Select(i => i with
            {
                Runs = [],
                RegisteredPlatforms = []
            })
            .ToList();
}