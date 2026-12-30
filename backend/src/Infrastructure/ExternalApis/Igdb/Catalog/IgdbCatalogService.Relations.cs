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
        [property: JsonPropertyName("standalone_expansions")] List<IgdbRelatedPayload>? StandaloneExpansions = null,
        [property: JsonPropertyName("id")] int Id = 0);

    private const int DlcBatchSize = 500;

    private static readonly string DlcFields = string.Join(", ", new[] { "dlcs", "expansions", "standalone_expansions" }
        .Select(f => $"{f}.name, {f}.cover.image_id, {f}.first_release_date"));

    public async Task<IReadOnlyList<CatalogGameDlc>> GetDlcsAsync(IReadOnlyCollection<int> gameIds, CancellationToken ct)
    {
        if (gameIds.Count == 0) return [];

        var token = await GetAccessTokenAsync(ct);
        var found = new List<CatalogGameDlc>();
        foreach (var batch in gameIds.Distinct().Chunk(DlcBatchSize))
        {
            var body = $"fields {DlcFields};\nwhere id = ({string.Join(",", batch)});\nlimit {DlcBatchSize};";
            var games = await PostIgdbAsync<List<IgdbRelationsPayload>>("games", body, token, ct) ?? [];
            found.AddRange(games.SelectMany(g => MapDlcs(g).Select(d => new CatalogGameDlc(g.Id, d))));
        }

        return found;
    }

    private static IEnumerable<CatalogRelatedDlc> MapDlcs(IgdbRelationsPayload game)
    {
        static IEnumerable<CatalogRelatedDlc> Map(List<IgdbRelatedPayload>? items, bool standalone) =>
            (items ?? []).Select(i => new CatalogRelatedDlc(
                i.Id,
                i.Name,
                string.IsNullOrWhiteSpace(i.Cover?.ImageId)
                    ? null
                    : $"https://images.igdb.com/igdb/image/upload/t_cover_big/{i.Cover.ImageId}.jpg",
                i.FirstReleaseDate is { } date ? DateTimeOffset.FromUnixTimeSeconds(date).Year : null,
                standalone));

        return Map(game.StandaloneExpansions, standalone: true)
            .Concat(Map(game.Expansions, standalone: false))
            .Concat(Map(game.Dlcs, standalone: false))
            .DistinctBy(d => d.IgdbId);
    }

    public async Task<CatalogRelations?> GetRelationsAsync(long igdbId, CancellationToken ct)
    {
        var token = await GetAccessTokenAsync(ct);
        var body =
            $"fields name, game_type, parent_game.name, {DlcFields};\n" +
            $"where id = {igdbId};";

        var game = (await PostIgdbAsync<List<IgdbRelationsPayload>>("games", body, token, ct))?.FirstOrDefault();
        if (game is null)
        {
            return null;
        }

        return new CatalogRelations(
            game.Name,
            game.GameType,
            game.ParentGame?.Id,
            game.ParentGame?.Name,
            [.. MapDlcs(game)]);
    }
}
