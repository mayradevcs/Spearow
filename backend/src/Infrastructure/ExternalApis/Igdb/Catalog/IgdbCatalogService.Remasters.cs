using Application.Contracts;
using Domain.Entities;
using Domain.Services;
using Microsoft.Extensions.Logging;

namespace Infrastructure.ExternalApis.Igdb;

public sealed partial class IgdbCatalogService
{
    private async Task<List<CatalogGameDto>> ResolveBaseGamesFromRemasterQueryAsync(
        string rawQuery,
        string token,
        CancellationToken ct)
    {
        try
        {
            var sanitized = SanitizeApicalypseQuery(rawQuery);
            var body =
                $"search \"{sanitized}\";\n" +
                "fields id, version_parent, parent_game, game_type;\n" +
                "where game_type = (9, 10, 11) & (version_parent != null | parent_game != null);\n" +
                "limit 10;";

            var remasters = await PostIgdbAsync<List<IgdbChildPlatformPayload>>("games", body, token, ct) ?? [];
            var parentIds = remasters
                .SelectMany(r => new[] { r.VersionParent, r.ParentGame })
                .Where(id => id is > 0)
                .Select(id => id!.Value)
                .Distinct()
                .ToList();

            if (parentIds.Count == 0)
            {
                return [];
            }

            var resolved = await GetByIdsAsync(parentIds, ct);
            var eligible = resolved
                .Where(item =>
                    item.VersionParentId is null or <= 0 &&
                    (!item.GameType.HasValue || GameEditionFilter.IsAllowedIgdbGameType(item.GameType.Value)) &&
                    !GameEditionFilter.IsCommercialEditionTitle(item.Title))
                .ToList();

            return DeduplicateSearchResults(eligible);
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            logger?.LogWarning(
                ex,
                "Falha ao resolver jogos base a partir da consulta de remaster '{Query}' na IGDB.",
                rawQuery);
            return [];
        }
    }

    private static List<CatalogGameDto> PrioritizeRemakeResults(IReadOnlyList<CatalogGameDto> results) =>
        results
            .OrderBy(item =>
            {
                if (item.GameType == 8) return 0;
                if (item.Title.Contains("remake", StringComparison.OrdinalIgnoreCase)) return 1;
                return 2;
            })
            .ToList();
}
