using System.Text.Json.Serialization;
using Application.Contracts;

namespace Infrastructure.ExternalApis.Igdb;

public sealed partial class IgdbCatalogService
{
    private sealed record IgdbRelatedPayload(
        [property: JsonPropertyName("id")] int Id,
        [property: JsonPropertyName("name")] string Name,
        [property: JsonPropertyName("cover")] IgdbCoverPayload? Cover = null,
        [property: JsonPropertyName("first_release_date")] long? FirstReleaseDate = null);

    private sealed record IgdbRelationsPayload(
        [property: JsonPropertyName("name")] string Name,
        [property: JsonPropertyName("game_type")] int? GameType = null,
        [property: JsonPropertyName("parent_game")] IgdbRelatedPayload? ParentGame = null,
        [property: JsonPropertyName("dlcs")] List<IgdbRelatedPayload>? Dlcs = null,
        [property: JsonPropertyName("expansions")] List<IgdbRelatedPayload>? Expansions = null,
        [property: JsonPropertyName("standalone_expansions")] List<IgdbRelatedPayload>? StandaloneExpansions = null);

    public async Task<CatalogRelations?> GetRelationsAsync(long igdbId, CancellationToken ct)
    {
        var token = await GetAccessTokenAsync(ct);
        var related = string.Join(", ", new[] { "dlcs", "expansions", "standalone_expansions" }
            .Select(f => $"{f}.name, {f}.cover.image_id, {f}.first_release_date"));
        var body =
            $"fields name, game_type, parent_game.name, {related};\n" +
            $"where id = {igdbId};";

        var game = (await PostIgdbAsync<List<IgdbRelationsPayload>>("games", body, token, ct))?.FirstOrDefault();
        if (game is null)
        {
            return null;
        }

        static IEnumerable<CatalogRelatedDlc> Map(List<IgdbRelatedPayload>? items, bool standalone) =>
            (items ?? []).Select(i => new CatalogRelatedDlc(
                i.Id,
                i.Name,
                string.IsNullOrWhiteSpace(i.Cover?.ImageId)
                    ? null
                    : $"https://images.igdb.com/igdb/image/upload/t_cover_big/{i.Cover.ImageId}.jpg",
                i.FirstReleaseDate is { } date ? DateTimeOffset.FromUnixTimeSeconds(date).Year : null,
                standalone));

        return new CatalogRelations(
            game.Name,
            game.GameType,
            game.ParentGame?.Id,
            game.ParentGame?.Name,
            Map(game.StandaloneExpansions, standalone: true)
                .Concat(Map(game.Expansions, standalone: false))
                .Concat(Map(game.Dlcs, standalone: false))
                .DistinctBy(d => d.IgdbId)
                .ToList());
    }
}
