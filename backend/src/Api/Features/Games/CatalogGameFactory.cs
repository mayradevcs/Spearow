using Domain.Services;
using Application.Contracts;
using Domain.Entities;
using Infrastructure.ExternalApis.Igdb;

namespace Api.Features.Games;

/// <summary>
/// Único caminho para criar um <see cref="Game"/> global a partir de uma requisição: só com dados
/// do catálogo. Metadados enviados pelo cliente nunca entram na tabela compartilhada.
/// </summary>
internal static class CatalogGameFactory
{
    public const string UnavailableMessage =
        "Não foi possível confirmar este jogo no catálogo. Tente novamente em instantes.";

    public static Game Create(CatalogGameDto catalog)
    {
        var game = Game.Create(
            catalog.IgdbId,
            catalog.Title,
            catalog.Slug,
            catalog.CoverUrl,
            catalog.ReleaseYear,
            catalog.Genres,
            PlatformNormalizer.NormalizeLabels(catalog.Platforms),
            timeToBeatHastilyMinutes: catalog.TimeToBeatHastilyMinutes,
            timeToBeatNormallyMinutes: catalog.TimeToBeatNormallyMinutes,
            timeToBeatCompletelyMinutes: catalog.TimeToBeatCompletelyMinutes,
            summary: catalog.Summary,
            developer: catalog.Developer,
            themes: catalog.Themes,
            gameModes: null,
            franchiseSlug: catalog.FranchiseSlug,
            franchiseName: catalog.FranchiseName,
            firstReleaseDate: catalog.FirstReleaseDate,
            bannerUrl: catalog.BannerUrl);
        game.LinkOriginal(catalog.OriginalIgdbId);
        return game;
    }
}
