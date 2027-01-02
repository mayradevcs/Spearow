using Domain.Services;
using Application.Contracts;
using Domain.Entities;

namespace Api.Features.Games;

internal static class CatalogGameSync
{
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
            gameModes: catalogGame.GameModes,
            franchiseSlug: catalogGame.FranchiseSlug,
            franchiseName: catalogGame.FranchiseName,
            firstReleaseDate: catalogGame.FirstReleaseDate,
            bannerUrl: catalogGame.BannerUrl);
        game.LinkOriginal(catalogGame.OriginalIgdbId);
    }
}
