using System.Collections.Frozen;

namespace Infrastructure.ExternalApis.Igdb;

public static class IgdbPlatformNormalizer
{
    private sealed record PlatformDefinition(string Name, int[] IgdbIds, string[] Aliases);

    /// <summary>
    /// Lista enxuta oficial de plataformas exibida no contexto de Perfil / Onboarding.
    /// PS1 e Xbox original são cobertos por "Retrô" neste contexto.
    /// </summary>
    public static readonly IReadOnlyList<string> ProfilePlatforms = Array.AsReadOnly(new[]
    {
        "PC",
        "PS5",
        "PS4",
        "PS3",
        "PS2",
        "PSP",
        "PS Vita",
        "Xbox Series",
        "Xbox One",
        "Xbox 360",
        "Switch 2",
        "Switch",
        "3DS",
        "DS",
        "Mobile",
        "Portátil",
        "Emulador",
        "Retrô"
    });

    private static readonly PlatformDefinition[] Platforms =
    [
        new("PC", [6], ["PC (Microsoft Windows)"]),
        new("PS5", [167], ["PlayStation 5"]),
        new("PS4", [48], ["PlayStation 4"]),
        new("PS3", [9], ["PlayStation 3"]),
        new("PS2", [8], ["PlayStation 2"]),
        new("PS1", [7], ["PlayStation", "PlayStation 1"]),
        new("PSP", [38], ["PlayStation Portable"]),
        new("PS Vita", [46], ["PlayStation Vita"]),
        new("Xbox Series", [169], ["Xbox Series X|S", "Xbox Series X", "Xbox Series S", "XSX"]),
        new("Xbox One", [49], ["XOne"]),
        new("Xbox 360", [12], ["X360"]),
        new("Xbox", [11], ["Xbox Original"]),
        new("Switch 2", [508], ["Nintendo Switch 2"]),
        new("Switch", [130], ["Nintendo Switch"]),
        new("3DS", [37, 137], ["Nintendo 3DS", "New Nintendo 3DS"]),
        new("DS", [20], ["Nintendo DS"]),
        new("Wii U", [41], ["Nintendo Wii U"]),
        new("Wii", [5], ["Nintendo Wii"]),
        new("GameCube", [21], ["Nintendo GameCube"]),
        new("N64", [4], ["Nintendo 64"]),
        new("SNES", [19, 58], ["Super Nintendo", "Super Nintendo Entertainment System", "Super Famicom"]),
        new("NES", [18, 99], ["Nintendo Entertainment System", "Famicom"]),
        new("GBA", [24], ["Game Boy Advance"]),
        new("GBC", [22], ["Game Boy Color"]),
        new("GB", [33], ["Game Boy"]),
        new("Dreamcast", [23], ["Sega Dreamcast"]),
        new("Saturn", [32], ["Sega Saturn"]),
        new("Mega Drive", [29], ["Sega Mega Drive/Genesis", "Sega Genesis", "Genesis"]),
        new("Master System", [64], ["Sega Master System"]),
        new("Game Gear", [35], ["Sega Game Gear"]),
        new("Atari 2600", [59], ["Atari"]),
        new("Atari 5200", [66], []),
        new("Atari 7800", [60], []),
        new("Atari Lynx", [61], []),
        new("Atari Jaguar", [62], []),
        new("Neo Geo", [80, 136], ["Neo Geo AES", "Neo Geo CD"]),
        new("Arcade", [52], []),
        new("Mobile", [34, 39], ["Android", "iOS"]),
        new("Retrô", [], ["Retro"])
    ];

    public static readonly IReadOnlyList<string> CanonicalOrder = Array.AsReadOnly(
        Platforms.Select(platform => platform.Name).ToArray());

    private static readonly FrozenDictionary<int, string> IdAllowlist = Platforms
        .SelectMany(platform => platform.IgdbIds.Select(id => (Id: id, Name: platform.Name)))
        .ToFrozenDictionary(entry => entry.Id, entry => entry.Name);

    private static readonly FrozenDictionary<string, string> LabelAliases = Platforms
        .SelectMany(platform => platform.Aliases.Append(platform.Name)
            .Select(alias => (Alias: alias, Name: platform.Name)))
        .ToFrozenDictionary(
            entry => entry.Alias,
            entry => entry.Name,
            StringComparer.OrdinalIgnoreCase);

    private static readonly FrozenDictionary<string, int> OrderIndex = Platforms
        .Select((platform, index) => (Name: platform.Name, Index: index))
        .ToFrozenDictionary(
            entry => entry.Name,
            entry => entry.Index,
            StringComparer.OrdinalIgnoreCase);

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
