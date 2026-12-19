using Microsoft.Extensions.Logging;

namespace Infrastructure.ExternalApis.Igdb;

public sealed partial class IgdbCatalogService
{
    private async Task<Dictionary<int, List<string>>> FetchChildPlatformsByBaseIdsAsync(
        IReadOnlyCollection<int> baseGameIds,
        string token,
        CancellationToken ct)
    {
        var result = new Dictionary<int, HashSet<string>>();
        var distinctIds = baseGameIds
            .Where(id => id > 0)
            .Distinct()
            .ToList();

        if (distinctIds.Count == 0)
        {
            return [];
        }

        var idSet = distinctIds.ToHashSet();

        try
        {
            foreach (var chunk in distinctIds.Chunk(50))
            {
                string body;
                if (chunk.Length == 1)
                {
                    var id = chunk[0];
                    body =
                        "fields platforms.id, platforms.abbreviation, platforms.name, game_type, version_parent, parent_game;\n" +
                        $"where (version_parent = {id} | parent_game = {id}) & game_type = (9, 10, 11);\n" +
                        "limit 20;";
                }
                else
                {
                    var idList = string.Join(',', chunk);
                    var limit = Math.Min(500, chunk.Length * 20);
                    body =
                        "fields platforms.id, platforms.abbreviation, platforms.name, game_type, version_parent, parent_game;\n" +
                        $"where (version_parent = ({idList}) | parent_game = ({idList})) & game_type = (9, 10, 11);\n" +
                        $"limit {limit};";
                }

                var children = await PostIgdbAsync<List<IgdbChildPlatformPayload>>("games", body, token, ct) ?? [];
                foreach (var child in children)
                {
                    if (child.GameType.HasValue && child.GameType.Value is not (9 or 10 or 11))
                    {
                        continue;
                    }

                    var childPlatforms = ExtractCanonicalPlatforms(child.Platforms);
                    if (childPlatforms.Count == 0)
                    {
                        continue;
                    }

                    if (child.VersionParent is > 0 && idSet.Contains(child.VersionParent.Value))
                    {
                        AddPlatforms(result, child.VersionParent.Value, childPlatforms);
                    }

                    if (child.ParentGame is > 0 && idSet.Contains(child.ParentGame.Value))
                    {
                        AddPlatforms(result, child.ParentGame.Value, childPlatforms);
                    }
                }
            }
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            logger?.LogWarning(
                ex,
                "Falha ao consultar plataformas de versões filhas na IGDB para {Count} jogos base.",
                distinctIds.Count);
        }

        return result.ToDictionary(
            kvp => kvp.Key,
            kvp => IgdbPlatformNormalizer.MergeCanonical(kvp.Value));
    }

    private static void AddPlatforms(
        Dictionary<int, HashSet<string>> target,
        int baseGameId,
        IEnumerable<string> platforms)
    {
        if (!target.TryGetValue(baseGameId, out var set))
        {
            set = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            target[baseGameId] = set;
        }

        foreach (var platform in platforms)
        {
            set.Add(platform);
        }
    }

    private static List<string> ExtractCanonicalPlatforms(List<IgdbPlatformPayload>? platforms)
    {
        if (platforms is null || platforms.Count == 0)
        {
            return [];
        }

        var collected = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var platform in platforms)
        {
            if (platform.Id > 0)
            {
                foreach (var canonical in IgdbPlatformNormalizer.NormalizeFromIds([platform.Id]))
                {
                    collected.Add(canonical);
                }
            }
            else
            {
                var label = IgdbPlatformNormalizer.NormalizeLabel(platform.Abbreviation)
                    ?? IgdbPlatformNormalizer.NormalizeLabel(platform.Name);
                if (label is not null)
                {
                    collected.Add(label);
                }
            }
        }

        return IgdbPlatformNormalizer.MergeCanonical(collected);
    }
}
