using System.Collections.Frozen;
using Domain.Services;

namespace Infrastructure.ExternalApis.Igdb;

/// <summary>Traduz os IDs de plataforma da IGDB para os nomes canônicos do domínio.</summary>
public static class IgdbPlatformIds
{
    private static readonly FrozenDictionary<int, string> IdAllowlist = new (int Id, string Name)[]
    {
        (6, "PC"),
        (167, "PS5"),
        (48, "PS4"),
        (9, "PS3"),
        (8, "PS2"),
        (7, "PS1"),
        (38, "PSP"),
        (46, "PS Vita"),
        (169, "Xbox Series"),
        (49, "Xbox One"),
        (12, "Xbox 360"),
        (11, "Xbox"),
        (508, "Switch 2"),
        (130, "Switch"),
        (37, "3DS"),
        (137, "3DS"),
        (20, "DS"),
        (41, "Wii U"),
        (5, "Wii"),
        (21, "GameCube"),
        (4, "N64"),
        (19, "SNES"),
        (58, "SNES"),
        (18, "NES"),
        (99, "NES"),
        (24, "GBA"),
        (22, "GBC"),
        (33, "GB"),
        (23, "Dreamcast"),
        (32, "Saturn"),
        (29, "Mega Drive"),
        (64, "Master System"),
        (35, "Game Gear"),
        (59, "Atari 2600"),
        (66, "Atari 5200"),
        (60, "Atari 7800"),
        (61, "Atari Lynx"),
        (62, "Atari Jaguar"),
        (80, "Neo Geo"),
        (136, "Neo Geo"),
        (52, "Arcade"),
        (34, "Mobile"),
        (39, "Mobile")
    }.ToFrozenDictionary(entry => entry.Id, entry => entry.Name);

    public static List<string> Normalize(IEnumerable<int>? igdbPlatformIds)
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

        return PlatformNormalizer.OrderCanonical(matched);
    }
}
