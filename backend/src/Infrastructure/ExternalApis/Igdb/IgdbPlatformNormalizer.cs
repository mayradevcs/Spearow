namespace Infrastructure.ExternalApis.Igdb;

public static class IgdbPlatformNormalizer
{
    public static readonly IReadOnlyList<string> CanonicalOrder =
    [
        "PC",
        "PS5",
        "PS4",
        "PS3",
        "PS2",
        "PS1",
        "PSP",
        "PS Vita",
        "Switch 2",
        "Switch",
        "3DS",
        "DS",
        "Mobile",
        "Retrô"
    ];

    private static readonly IReadOnlyDictionary<int, string> IdAllowlist = new Dictionary<int, string>
    {
        [6] = "PC",
        [7] = "PS1",
        [8] = "PS2",
        [9] = "PS3",
        [48] = "PS4",
        [167] = "PS5",
        [38] = "PSP",
        [46] = "PS Vita",
        [130] = "Switch",
        [508] = "Switch 2",
        [20] = "DS",
        [37] = "3DS",
        [137] = "3DS",
        [34] = "Mobile",
        [39] = "Mobile",
        [18] = "Retrô",
        [19] = "Retrô",
        [4] = "Retrô",
        [21] = "Retrô",
        [5] = "Retrô",
        [33] = "Retrô",
        [22] = "Retrô",
        [24] = "Retrô",
        [64] = "Retrô",
        [29] = "Retrô",
        [32] = "Retrô",
        [23] = "Retrô",
        [52] = "Retrô",
        [80] = "Retrô"
    };

    private static readonly Dictionary<string, string> LabelAliases = new(StringComparer.OrdinalIgnoreCase)
    {
        ["PC"] = "PC",
        ["PC (Microsoft Windows)"] = "PC",
        ["PS1"] = "PS1",
        ["PlayStation"] = "PS1",
        ["PlayStation 1"] = "PS1",
        ["PS2"] = "PS2",
        ["PlayStation 2"] = "PS2",
        ["PS3"] = "PS3",
        ["PlayStation 3"] = "PS3",
        ["PS4"] = "PS4",
        ["PlayStation 4"] = "PS4",
        ["PS5"] = "PS5",
        ["PlayStation 5"] = "PS5",
        ["PSP"] = "PSP",
        ["PlayStation Portable"] = "PSP",
        ["PS Vita"] = "PS Vita",
        ["PlayStation Vita"] = "PS Vita",
        ["Switch"] = "Switch",
        ["Nintendo Switch"] = "Switch",
        ["Switch 2"] = "Switch 2",
        ["Nintendo Switch 2"] = "Switch 2",
        ["DS"] = "DS",
        ["Nintendo DS"] = "DS",
        ["3DS"] = "3DS",
        ["Nintendo 3DS"] = "3DS",
        ["New Nintendo 3DS"] = "3DS",
        ["Mobile"] = "Mobile",
        ["Android"] = "Mobile",
        ["iOS"] = "Mobile",
        ["Retrô"] = "Retrô",
        ["Retro"] = "Retrô",
        ["NES"] = "Retrô",
        ["Nintendo Entertainment System"] = "Retrô",
        ["SNES"] = "Retrô",
        ["Super Nintendo"] = "Retrô",
        ["Super Nintendo Entertainment System"] = "Retrô",
        ["N64"] = "Retrô",
        ["Nintendo 64"] = "Retrô",
        ["GameCube"] = "Retrô",
        ["Nintendo GameCube"] = "Retrô",
        ["Wii"] = "Retrô",
        ["GB"] = "Retrô",
        ["Game Boy"] = "Retrô",
        ["GBC"] = "Retrô",
        ["Game Boy Color"] = "Retrô",
        ["GBA"] = "Retrô",
        ["Game Boy Advance"] = "Retrô",
        ["Master System"] = "Retrô",
        ["Sega Master System"] = "Retrô",
        ["Mega Drive"] = "Retrô",
        ["Sega Mega Drive/Genesis"] = "Retrô",
        ["Sega Genesis"] = "Retrô",
        ["Saturn"] = "Retrô",
        ["Sega Saturn"] = "Retrô",
        ["Dreamcast"] = "Retrô",
        ["Arcade"] = "Retrô",
        ["Neo Geo AES"] = "Retrô"
    };

    private static readonly Dictionary<string, int> OrderIndex = CanonicalOrder
        .Select((name, index) => (name, index))
        .ToDictionary(x => x.name, x => x.index, StringComparer.OrdinalIgnoreCase);

    public static List<string> NormalizeFromIds(IEnumerable<int>? igdbPlatformIds)
    {
        if (igdbPlatformIds is null)
        {
            return [];
        }

        var matched = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var id in igdbPlatformIds)
        {
            if (IdAllowlist.TryGetValue(id, out var canonical))
            {
                matched.Add(canonical);
            }
        }

        return OrderCanonical(matched);
    }

    public static string? NormalizeLabel(string? raw)
    {
        var trimmed = raw?.Trim();
        if (string.IsNullOrWhiteSpace(trimmed))
        {
            return null;
        }

        return LabelAliases.TryGetValue(trimmed, out var canonical) ? canonical : null;
    }

    public static List<string> NormalizeLabels(IEnumerable<string>? rawLabels)
    {
        if (rawLabels is null)
        {
            return [];
        }

        var matched = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var raw in rawLabels)
        {
            var canonical = NormalizeLabel(raw);
            if (canonical is not null)
            {
                matched.Add(canonical);
            }
        }

        return OrderCanonical(matched);
    }

    public static string? NormalizeOptionalUserPlatform(string? raw)
    {
        var trimmed = raw?.Trim();
        if (string.IsNullOrWhiteSpace(trimmed))
        {
            return null;
        }

        if (string.Equals(trimmed, "Emulador", StringComparison.OrdinalIgnoreCase))
        {
            return "Emulador";
        }

        if (string.Equals(trimmed, "Portátil", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(trimmed, "Portatil", StringComparison.OrdinalIgnoreCase))
        {
            return "Portátil";
        }

        return NormalizeLabel(trimmed);
    }

    public static string NormalizeUserPlatform(string? raw) =>
        NormalizeOptionalUserPlatform(raw) ?? "PC";

    public static List<string> MergeCanonical(params IEnumerable<string>?[] sources)
    {
        var matched = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var source in sources)
        {
            if (source is null)
            {
                continue;
            }

            foreach (var raw in source)
            {
                var canonical = NormalizeLabel(raw);
                if (canonical is not null)
                {
                    matched.Add(canonical);
                }
            }
        }

        return OrderCanonical(matched);
    }

    private static List<string> OrderCanonical(IEnumerable<string> values) =>
        values
            .OrderBy(v => OrderIndex.TryGetValue(v, out var idx) ? idx : int.MaxValue)
            .ToList();
}
