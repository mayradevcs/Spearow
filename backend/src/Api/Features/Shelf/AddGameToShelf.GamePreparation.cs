using Domain.Services;
using Api.Features.Games;
using Application.Abstractions;
using Application.Contracts;
using Domain.Entities;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

public static partial class AddGameToShelf
{
    private static async Task<(
        Game? Game,
        DateTimeOffset Now,
        string CanonicalUserPlatform,
        string? CanonicalPlayedPlatform,
        int? EffectiveCompletedYear)> PrepareGameAsync(
        Request request,
        CatalogGameDto? catalogGame,
        AppDbContext db,
        IGameCatalogProvider catalogProvider,
        IGameDurationProvider durationProvider,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var rawPlatform = request.PlayedPlatform ?? request.Platform;
        var canonicalPlayedPlatform = PlatformNormalizer.NormalizePlayedPlatform(rawPlatform);
        var canonicalUserPlatform = canonicalPlayedPlatform ?? string.Empty;
        var effectiveCompletedYear = request.CompletedYear ?? request.CompletionYear;

        var now = timeProvider.GetUtcNow();
        var game = await db.Games.FirstOrDefaultAsync(g => g.IgdbId == request.IgdbId, ct);
        if (game is null && catalogGame is null)
        {
            return (null, now, canonicalUserPlatform, canonicalPlayedPlatform, effectiveCompletedYear);
        }

        Game.EnsureStatusAllowed(catalogGame?.FirstReleaseDate ?? game?.FirstReleaseDate, request.Status, now);

        if (game is null)
        {
            game = CatalogGameFactory.Create(catalogGame!);
            db.Games.Add(game);
        }
        else if (catalogGame is not null)
        {
            game.ApplyCatalog(catalogGame, catalogProvider.SupportsAggregatedPlatforms);
        }

        await GameDurationSync.ApplyIfNeededAsync(game, durationProvider, now, ct);

        return (game, now, canonicalUserPlatform, canonicalPlayedPlatform, effectiveCompletedYear);
    }
}
