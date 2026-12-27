using Domain.Services;
using Application.Contracts;
using Domain.Entities;

namespace Api.Features.Games;

internal static class CatalogGameSync
{
    /// <summary>
    /// Atualiza um jogo já persistido somente com dados do catálogo, nunca com dados enviados pelo cliente.
    /// </summary>
    public static void ApplyCatalog(this Game game, CatalogGameDto catalogGame, bool mergePlatforms)
    {
        var platforms = PlatformNormalizer.NormalizeLabels(catalogGame.Platforms);

        game.UpdateMetadata(
            catalogGame.CoverUrl,
            catalogGame.ReleaseYear,
            catalogGame.Genres,
            mergePlatforms ? PlatformNormalizer.MergeCanonical(game.OfficialPlatforms, platforms) : platforms,
            catalogGame.TimeToBeatHastilyMinutes,
            catalogGame.TimeToBeatNormallyMinutes,
            catalogGame.TimeToBeatCompletelyMinutes,
            catalogGame.Summary,
            catalogGame.Developer,
            catalogGame.Themes,
            gameModes: null,
            franchiseSlug: catalogGame.FranchiseSlug,
            franchiseName: catalogGame.FranchiseName,
            firstReleaseDate: catalogGame.FirstReleaseDate,
            bannerUrl: catalogGame.BannerUrl);
        game.LinkOriginal(catalogGame.OriginalIgdbId);
    }
}
