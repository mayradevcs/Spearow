using Domain.Services;
using Application.Contracts;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Games;

/// <summary>
/// Manutenção sob demanda (<c>dotnet run -- resync-platforms</c>): reconsulta a IGDB em lote e
/// acrescenta plataformas ausentes nos jogos já salvos. Nunca remove plataformas reconhecidas.
/// </summary>
public static class ResyncPlatforms
{
    public const string CommandName = "resync-platforms";

    public static async Task<int> RunAsync(
        AppDbContext db,
        IGameCatalogProvider catalogProvider,
        CancellationToken ct)
    {
        if (!catalogProvider.SupportsAggregatedPlatforms)
        {
            throw new InvalidOperationException(
                "Configure Twitch:ClientId e Twitch:ClientSecret para consultar a IGDB.");
        }

        var games = await db.Games
            .Where(g => g.IgdbId > 0 && g.IgdbId <= int.MaxValue)
            .ToListAsync(ct);

        var fetched = (await catalogProvider.GetByIdsAsync(games.Select(g => (int)g.IgdbId).ToList(), ct))
            .DistinctBy(dto => dto.IgdbId)
            .ToDictionary(dto => (long)dto.IgdbId);

        var updated = 0;
        foreach (var game in games)
        {
            if (!fetched.TryGetValue(game.IgdbId, out var dto) || dto.Platforms is not { Count: > 0 })
            {
                continue;
            }

            var merged = PlatformNormalizer.MergeCanonical(game.OfficialPlatforms, dto.Platforms);
            if (merged.Count == 0 ||
                game.OfficialPlatforms.SequenceEqual(merged, StringComparer.OrdinalIgnoreCase))
            {
                continue;
            }

            game.UpdateMetadata(
                coverUrl: null,
                releaseYear: null,
                genres: null,
                officialPlatforms: merged,
                timeToBeatHastilyMinutes: null,
                timeToBeatNormallyMinutes: null,
                timeToBeatCompletelyMinutes: null,
                summary: null,
                developer: null);
            updated++;
        }

        await db.SaveChangesAsync(ct);
        return updated;
    }
}
