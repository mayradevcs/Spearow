namespace Domain.Entities;

public sealed partial class Game
{
    public IReadOnlyList<string> GetAvailableShelfPlatforms()
    {
        return GetAvailableShelfPlatforms(OfficialPlatforms);
    }

    public static IReadOnlyList<string> GetAvailableShelfPlatforms(
        IReadOnlyCollection<string> officialPlatforms)
    {
        var result = new List<string>(officialPlatforms.Count + UniversalExecutionPlatforms.Count);
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var platform in officialPlatforms)
        {
            if (seen.Add(platform))
            {
                result.Add(platform);
            }
        }

        foreach (var universal in UniversalExecutionPlatforms)
        {
            if (seen.Add(universal))
            {
                result.Add(universal);
            }
        }

        return result;
    }
}
