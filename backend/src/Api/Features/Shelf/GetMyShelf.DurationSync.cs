using Application.Abstractions;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

public static partial class GetMyShelf
{
    private const int MaxOnDemandDurationSyncPerRequest = 5;

    private static async Task<Dictionary<Guid, (
        int? MainStoryMinutes,
        int? ExplorerMinutes,
        int? CompletionistMinutes,
        string? DurationSource)>> SyncDurationsAsync(
        IReadOnlyCollection<GameSyncCandidate> candidates,
        AppDbContext db,
        IGameDurationProvider durationProvider,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var syncedDurationsByGameId = new Dictionary<Guid, (
            int? MainStoryMinutes,
            int? ExplorerMinutes,
            int? CompletionistMinutes,
            string? DurationSource)>();
        var gamesNeedingDurationSync = candidates
            .Where(x => x.DurationSyncedAtUtc is null ||
                        (string.Equals(x.DurationSource, "igdb", StringComparison.OrdinalIgnoreCase) &&
                         x.MainStoryMinutes is null))
            .Select(x => x.GameId)
            .Distinct()
            .Take(MaxOnDemandDurationSyncPerRequest)
            .ToList();

        if (gamesNeedingDurationSync.Count > 0)
        {
            var trackedGames = await db.Games
                .Where(g => gamesNeedingDurationSync.Contains(g.Id))
                .ToListAsync(ct);

            var now = timeProvider.GetUtcNow();
            var hasDurationChanges = false;
            foreach (var game in trackedGames)
            {
                if (!game.NeedsDurationSync())
                {
                    continue;
                }

                var estimate = await durationProvider.ResolveAsync(
                    game.IgdbId,
                    game.Title,
                    game.ReleaseYear > 0 ? game.ReleaseYear : null,
                    game.Developer,
                    ct);

                game.ApplySyncedDurations(
                    estimate?.MainStoryMinutes,
                    estimate?.ExplorerMinutes,
                    estimate?.CompletionistMinutes,
                    estimate?.Source,
                    now);

                syncedDurationsByGameId[game.Id] = (
                    game.MainStoryMinutes,
                    game.ExplorerMinutes,
                    game.CompletionistMinutes,
                    game.DurationSource);
                hasDurationChanges = true;
            }

            if (hasDurationChanges)
            {
                await db.SaveChangesAsync(ct);
            }
        }

        return syncedDurationsByGameId;
    }
}
