using System.Collections.Frozen;

namespace Domain.Services;

/// <summary>Nomes canônicos de plataforma do produto e os apelidos aceitos para cada um.</summary>
public static class PlatformNormalizer
{
    private sealed record PlatformDefinition(string Name, string[] Aliases);

    private static readonly PlatformDefinition[] Platforms =
    [
        new("PC", ["PC (Microsoft Windows)"]),
        new("PS5", ["PlayStation 5"]),
        new("PS4", ["PlayStation 4"]),
        new("PS3", ["PlayStation 3"]),
        new("PS2", ["PlayStation 2"]),
        new("PS1", ["PlayStation", "PlayStation 1"]),
        new("PSP", ["PlayStation Portable"]),
        new("PS Vita", ["PlayStation Vita"]),
        new("Xbox Series", ["Xbox Series X|S", "Xbox Series X", "Xbox Series S", "XSX"]),
        new("Xbox One", ["XOne"]),
        new("Xbox 360", ["X360"]),
        new("Xbox", ["Xbox Original"]),
        new("Switch 2", ["Nintendo Switch 2"]),
        new("Switch", ["Nintendo Switch"]),
        new("3DS", ["Nintendo 3DS", "New Nintendo 3DS"]),
        new("DS", ["Nintendo DS"]),
        new("Wii U", ["Nintendo Wii U"]),
        new("Wii", ["Nintendo Wii"]),
        new("GameCube", ["Nintendo GameCube"]),
        new("N64", ["Nintendo 64"]),
        new("SNES", ["Super Nintendo", "Super Nintendo Entertainment System", "Super Famicom"]),
        new("NES", ["Nintendo Entertainment System", "Famicom"]),
        new("GBA", ["Game Boy Advance"]),
        new("GBC", ["Game Boy Color"]),
        new("GB", ["Game Boy"]),
        new("Dreamcast", ["Sega Dreamcast"]),
        new("Saturn", ["Sega Saturn"]),
        new("Mega Drive", ["Sega Mega Drive/Genesis", "Sega Genesis", "Genesis"]),
        new("Master System", ["Sega Master System"]),
        new("Game Gear", ["Sega Game Gear"]),
        new("Atari 2600", ["Atari"]),
        new("Atari 5200", []),
        new("Atari 7800", []),
        new("Atari Lynx", []),
        new("Atari Jaguar", []),
        new("Neo Geo", ["Neo Geo AES", "Neo Geo CD"]),
        new("Arcade", []),
        new("Mobile", ["Android", "iOS"]),
        new("Retrô", ["Retro"])
    ];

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

    public static string NormalizeUserPlatformOrDefault(string? raw) =>
        NormalizeOptionalUserPlatform(raw) ?? (string.IsNullOrWhiteSpace(raw) ? "PC" : raw.Trim());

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

    /// <summary>Plataforma informada como "jogada": canônica quando conhecida, senão o texto digitado.</summary>
    public static string? NormalizePlayedPlatform(string? raw) =>
        NormalizeOptionalUserPlatform(raw) ?? (string.IsNullOrWhiteSpace(raw) ? null : raw.Trim());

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

    public static List<string> OrderCanonical(IEnumerable<string> values) =>
        values
            .OrderBy(v => OrderIndex.TryGetValue(v, out var idx) ? idx : int.MaxValue)
            .ToList();
}
