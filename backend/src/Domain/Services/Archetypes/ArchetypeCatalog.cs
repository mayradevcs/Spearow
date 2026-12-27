namespace Domain.Services;

internal static class ArchetypeCatalog
{
    public static readonly HashSet<string> SoulslikeSlugs = new(StringComparer.OrdinalIgnoreCase)
    {
        "demons-souls",
        "dark-souls",
        "dark-souls-remastered",
        "dark-souls-ii",
        "dark-souls-ii-scholar-of-the-first-sin",
        "dark-souls-iii",
        "bloodborne",
        "sekiro-shadows-die-twice",
        "elden-ring",
        "nioh",
        "nioh-2",
        "lies-of-p",
        "lords-of-the-fallen",
        "the-lords-of-the-fallen",
        "mortal-shell",
        "the-surge",
        "the-surge-2",
        "code-vein",
        "wo-long-fallen-dynasty",
        "thymesia",
        "steelrising",
        "salt-and-sanctuary",
        "remnant-from-the-ashes",
        "remnant-ii",
        "another-crabs-treasure",
        "black-myth-wukong",
        "the-first-berserker-khazan"
    };

    public static readonly HashSet<string> SoulslikeKeywords = new(StringComparer.OrdinalIgnoreCase)
    {
        "souls-like",
        "soulslike",
        "soulsborne"
    };

    public static readonly HashSet<string> HorrorThemes = new(StringComparer.OrdinalIgnoreCase)
    {
        "Horror",
        "Terror",
        "Survival Horror",
        "Terror de Sobrevivência"
    };

    public static readonly HashSet<string> RetroPlatforms = new(StringComparer.OrdinalIgnoreCase)
    {
        "Retrô",
        "Retro",
        "Emulador",
        "Emulator",
        "PS1",
        "PlayStation",
        "PlayStation 1",
        "PS2",
        "PlayStation 2",
        "PSP",
        "PlayStation Portable",
        "PS Vita",
        "PlayStation Vita",
        "NES",
        "SNES",
        "Super Nintendo",
        "N64",
        "Nintendo 64",
        "GameCube",
        "Wii",
        "GB",
        "Game Boy",
        "GBC",
        "Game Boy Color",
        "GBA",
        "Game Boy Advance",
        "DS",
        "Nintendo DS",
        "3DS",
        "Nintendo 3DS",
        "Master System",
        "Mega Drive",
        "Genesis",
        "Sega Genesis",
        "Saturn",
        "Dreamcast",
        "Arcade",
        "Neo Geo",
        "Neo Geo AES",
        "Atari",
        "Atari 2600",
        "R36S",
        "G2",
        "Miyoo Mini",
        "Anbernic",
        "Retroid",
        "Trimui",
        "Xbox",
        "Xbox Original"
    };

    private static readonly Dictionary<string, (string Rarity, string Label, int Rank)> RarityByCode =
        new(StringComparer.Ordinal)
        {
            // Épico
                        ["hunter_100"] = ("epico", "Épico", 0),
            ["profissional"] = ("epico", "Épico", 0),
            ["zerador"] = ("epico", "Épico", 0),

            // Raro
            ["sadico"] = ("raro", "Raro", 1),
            ["horror_fan"] = ("raro", "Raro", 1),
            ["franchise_fan"] = ("raro", "Raro", 1),
            ["garimpeiro"] = ("raro", "Raro", 1),
            ["nostalgico"] = ("raro", "Raro", 1),
            ["fanboy"] = ("raro", "Raro", 1),

            // Incomum
            ["retro"] = ("incomum", "Incomum", 2),
            ["sem_fanboy"] = ("incomum", "Incomum", 2),
            ["explorador_mundos"] = ("incomum", "Incomum", 2),
            ["genre_fan"] = ("incomum", "Incomum", 2),
            ["antenado"] = ("incomum", "Incomum", 2),
            ["de_lua"] = ("incomum", "Incomum", 2),
            ["turista"] = ("incomum", "Incomum", 2),

            // Comum
            ["so_a_historia"] = ("comum", "Comum", 3),
            ["ninguem_vence"] = ("comum", "Comum", 3),
            ["enjoado"] = ("comum", "Comum", 3),
        };

    public static int GetRarityRank(string rarity) => rarity switch
    {
        "epico" => 0,
        "raro" => 1,
        "incomum" => 2,
        "comum" => 3,
        _ => 4
    };

    public static PlayerArchetypeTag CreateTag(
        string code,
        string label,
        double score,
        string reason,
        IReadOnlyList<PlayerArchetypeExampleGame>? exampleGames = null)
    {
        var (rarity, rarityLabel, _) = RarityByCode[code];
        return new PlayerArchetypeTag(
            Code: code,
            Label: label,
            Rarity: rarity,
            RarityLabel: rarityLabel,
            Score: score,
            Reason: reason,
            ExampleGames: exampleGames);
    }

    public static PlayerArchetypeTag CreateInitialTag(
        string code,
        string label,
        double score,
        string reason,
        IReadOnlyList<PlayerArchetypeExampleGame>? exampleGames = null) =>
        new(code, label, "inicial", "Inicial", score, reason, exampleGames);
}
