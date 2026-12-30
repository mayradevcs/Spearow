using Application.Contracts;
using Domain.Services;
using Infrastructure.Data;
using Infrastructure.Media;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Games;

internal static class StaffEdits
{
    public static async Task<IReadOnlyList<CatalogGameDto>> ApplyAsync(
        IReadOnlyList<CatalogGameDto> items, AppDbContext db, CancellationToken ct)
    {
        var ids = items.Where(i => i.IgdbId > 0).Select(i => (long)i.IgdbId).Distinct().ToList();
        if (ids.Count == 0) return items;

        var edited = (await db.Games.AsNoTracking()
                .Where(g => ids.Contains(g.IgdbId)
                    && (g.PlatformsLocked || g.BannerLocked || g.CoverUrl.StartsWith(MediaStore.CoverPathPrefix)))
                .Select(g => new { g.IgdbId, g.CoverUrl, g.PlatformsLocked, g.OfficialPlatforms, g.BannerLocked, g.BannerUrl })
                .ToListAsync(ct))
            .DistinctBy(g => g.IgdbId)
            .ToDictionary(g => g.IgdbId);
        if (edited.Count == 0) return items;

        return [.. items
            .Select(item => !edited.TryGetValue(item.IgdbId, out var game)
                ? item
                : item with
                {
                    CoverUrl = game.CoverUrl.StartsWith(MediaStore.CoverPathPrefix, StringComparison.Ordinal)
                        ? game.CoverUrl
                        : item.CoverUrl,
                    Platforms = game.PlatformsLocked
                        ? PlatformNormalizer.NormalizeLabels(game.OfficialPlatforms)
                        : item.Platforms,
                    BannerUrl = game.BannerLocked ? game.BannerUrl : item.BannerUrl
                })];
    }
}
