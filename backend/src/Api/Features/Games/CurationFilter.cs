using Application.Contracts;
using Domain.Entities;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Games;

/// <summary>Tira das vitrines o que a curadoria não deixa aparecer como jogo.</summary>
internal static class CurationFilter
{
    public static async Task<IReadOnlyList<CatalogGameDto>> ApplyAsync(
        IReadOnlyList<CatalogGameDto> items, AppDbContext db, CancellationToken ct)
    {
        var ids = items.Where(i => i.IgdbId > 0).Select(i => (long)i.IgdbId).Distinct().ToList();
        if (ids.Count == 0) return items;

        var entries = await db.Dlcs.AsNoTracking()
            .Where(d => ids.Contains(d.IgdbId))
            .ToDictionaryAsync(d => d.IgdbId, ct);

        var hidden = (await db.GameRulings.AsNoTracking()
            .Where(r => r.IsHidden && ids.Contains(r.IgdbId))
            .Select(r => r.IgdbId)
            .ToListAsync(ct)).ToHashSet();

        return items
            .Where(item => !hidden.Contains(item.IgdbId))
            .Where(item => Dlc.ShowsAsGame(entries.GetValueOrDefault(item.IgdbId), item.GameType))
            .ToList();
    }
}
