using Application.Contracts;
using Domain.Services;

namespace Api.Features.Shelf;

internal static class GameEditionRegistrationGuard
{
    public static async Task<string?> ValidateAsync(
        int igdbId,
        string? title,
        int? versionParentId,
        IGameCatalogProvider catalogProvider,
        CancellationToken ct)
    {
        var (error, _) = await ValidateAndFetchAsync(igdbId, title, versionParentId, catalogProvider, ct);
        return error;
    }

    public static async Task<(string? Error, CatalogGameDto? CatalogGame)> ValidateAndFetchAsync(
        int igdbId,
        string? title,
        int? versionParentId,
        IGameCatalogProvider catalogProvider,
        CancellationToken ct)
    {
        if (versionParentId is > 0)
        {
            return (GameEditionFilter.SpecialEditionRejectionMessage, null);
        }

        if (GameEditionFilter.IsCommercialEditionTitle(title))
        {
            return (GameEditionFilter.SpecialEditionRejectionMessage, null);
        }

        if (igdbId <= 0)
        {
            return (null, null);
        }

        IReadOnlyList<CatalogGameDto> catalogMatches;
        try
        {
            catalogMatches = await catalogProvider.GetByIdsAsync([igdbId], ct);
        }
        catch (HttpRequestException)
        {
            return (null, null);
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            return (null, null);
        }

        var catalogGame = catalogMatches.FirstOrDefault();
        if (catalogGame is null)
        {
            return (null, null);
        }

        if (catalogGame.VersionParentId is > 0)
        {
            return (GameEditionFilter.SpecialEditionRejectionMessage, catalogGame);
        }

        if (catalogGame.GameType.HasValue && !GameEditionFilter.IsAllowedIgdbGameType(catalogGame.GameType.Value))
        {
            return (GameEditionFilter.DisallowedGameTypeRejectionMessage, catalogGame);
        }

        if (GameEditionFilter.IsCommercialEditionTitle(catalogGame.Title))
        {
            return (GameEditionFilter.SpecialEditionRejectionMessage, catalogGame);
        }

        return (null, catalogGame);
    }
}
