using Application.Contracts;
using Domain.Entities;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Games;

public sealed class DlcDiscovery(
    IServiceScopeFactory scopeFactory,
    TimeProvider timeProvider,
    ILogger<DlcDiscovery> logger) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromHours(24);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval);
        do
        {
            try
            {
                await SyncAsync(stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogWarning(ex, "Falha ao procurar DLCs novas.");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    public async Task SyncAsync(CancellationToken ct)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var shelf = await db.Games.AsNoTracking()
            .Where(g => g.IgdbId > 0 && g.IgdbId <= int.MaxValue && db.UserGames.Any(u => u.GameId == g.Id))
            .Select(g => g.IgdbId)
            .ToListAsync(ct);
        if (shelf.Count == 0) return;

        var catalog = scope.ServiceProvider.GetRequiredService<IGameCatalogProvider>();
        var found = (await catalog.GetDlcsAsync([.. shelf.Select(id => (int)id)], ct))
            .DistinctBy(d => d.Dlc.IgdbId)
            .ToList();
        if (found.Count == 0) return;

        var ids = found.Select(d => (long)d.Dlc.IgdbId).ToList();
        var known = await db.Dlcs.Where(d => ids.Contains(d.IgdbId)).ToDictionaryAsync(d => d.IgdbId, ct);
        var ignored = await db.IgnoredDlcs.AsNoTracking()
            .Where(d => ids.Contains(d.IgdbId))
            .Select(d => d.IgdbId)
            .ToHashSetAsync(ct);
        var waiting = await db.PendingDlcs.AsNoTracking()
            .Where(d => ids.Contains(d.IgdbId))
            .Select(d => d.IgdbId)
            .ToHashSetAsync(ct);
        var now = timeProvider.GetUtcNow();

        foreach (var (parentId, dlc) in found)
        {
            if (known.TryGetValue(dlc.IgdbId, out var entry))
            {
                entry.Refresh(dlc.Name, dlc.CoverUrl);
            }
            else if (!ignored.Contains(dlc.IgdbId) && !waiting.Contains(dlc.IgdbId) && !string.IsNullOrWhiteSpace(dlc.Name))
            {
                db.PendingDlcs.Add(PendingDlc.Create(
                    dlc.IgdbId,
                    parentId,
                    dlc.Name,
                    dlc.IsStandalone ? DlcKind.Standalone : DlcKind.Campaign,
                    dlc.CoverUrl,
                    dlc.ReleaseYear,
                    now));
            }
        }

        await db.SaveChangesAsync(ct);
    }
}
