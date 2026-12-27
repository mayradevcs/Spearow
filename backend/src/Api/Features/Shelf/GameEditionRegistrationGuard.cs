using Application.Contracts;
using Domain.Services;

namespace Api.Features.Shelf;

internal static class GameEditionRegistrationGuard
{
    public static async Task<(string? Error, CatalogGameDto? CatalogGame)> ValidateAndFetchAsync(
        int igdbId,
        string? title,
        int? versionParentId,
        IGameCatalogProvider catalogProvider,
        CancellationToken ct,
        ILogger? logger = null)
    {
        var requestError = Validate(title, versionParentId, catalogGame: null);
        if (requestError is not null)
        {
            return (requestError, null);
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
        catch (HttpRequestException ex)
        {
            logger?.LogWarning(ex, "Falha HTTP ao validar edição do jogo IgdbId {IgdbId} na IGDB.", igdbId);
            return (null, null);
        }
        catch (OperationCanceledException ex) when (!ct.IsCancellationRequested)
        {
            logger?.LogWarning(ex, "Timeout ao validar edição do jogo IgdbId {IgdbId} na IGDB.", igdbId);
            return (null, null);
        }

        var catalogGame = catalogMatches.FirstOrDefault();
        return (Validate(title, versionParentId, catalogGame), catalogGame);
    }

    public static string? Validate(string? title, int? versionParentId, CatalogGameDto? catalogGame)
    {
        if (versionParentId is > 0 || GameEditionFilter.IsCommercialEditionTitle(title))
        {
            return GameEditionFilter.SpecialEditionRejectionMessage;
        }

        if (catalogGame is null)
        {
            return null;
        }

        if (catalogGame.VersionParentId is > 0)
        {
            return GameEditionFilter.SpecialEditionRejectionMessage;
        }

        if (catalogGame.GameType.HasValue && !GameEditionFilter.IsAllowedIgdbGameType(catalogGame.GameType.Value))
        {
            return GameEditionFilter.DisallowedGameTypeRejectionMessage;
        }

        if (catalogGame.IsMultiplayerOnly)
        {
            return GameEditionFilter.MultiplayerOnlyRejectionMessage;
        }

        return GameEditionFilter.IsCommercialEditionTitle(catalogGame.Title)
            ? GameEditionFilter.SpecialEditionRejectionMessage
            : null;
    }
}
