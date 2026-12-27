using Application.Contracts;
using Domain.Entities;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Games;

/// <summary>Tira das vitrines as DLCs que não aparecem como jogo.</summary>
internal static class DlcFilter
{
    public static async Task<IReadOnlyList<CatalogGameDto>> ApplyAsync(
        IReadOnlyList<CatalogGameDto> items, AppDbContext db, CancellationToken ct)
    {
        var ids = items.Where(i => i.IgdbId > 0).Select(i => (long)i.IgdbId).Distinct().ToList();
        if (ids.Count == 0) return items;

        var entries = await db.Dlcs.AsNoTracking()
            .Where(d => ids.Contains(d.IgdbId))
            .ToDictionaryAsync(d => d.IgdbId, ct);

        return items
            .Where(item => Dlc.ShowsAsGame(entries.GetValueOrDefault(item.IgdbId), item.GameType))
            .ToList();
    }
}
