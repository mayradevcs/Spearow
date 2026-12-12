using Application.Contracts;

namespace Infrastructure.ExternalApis;

public sealed class StubGameCatalogProvider : IGameCatalogProvider
{
    private static readonly IReadOnlyList<CatalogGameDto> StubGames =
    [
        new(
            IgdbId: 119133,
            Title: "Elden Ring",
            Slug: "elden-ring",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co4jni.jpg",
            ReleaseYear: 2022,
            Genres: ["RPG", "Aventura"],
            Platforms: ["PC", "PlayStation 5", "PlayStation 4", "Xbox Series X|S", "Xbox One"],
            TimeToBeatHastilyMinutes: 3480,
            TimeToBeatNormallyMinutes: 5940,
            TimeToBeatCompletelyMinutes: 7980,
            Summary: "Explore as Terras Intermédias em um RPG de ação em mundo aberto repleto de segredos e chefes memoráveis.",
            Developer: "FromSoftware"),
        new(
            IgdbId: 250616,
            Title: "Clair Obscur: Expedition 33",
            Slug: "clair-obscur-expedition-33",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co8765.jpg",
            ReleaseYear: 2025,
            Genres: ["RPG", "Estratégia por Turnos"],
            Platforms: ["PC", "PlayStation 5", "Xbox Series X|S"],
            TimeToBeatHastilyMinutes: 1680,
            TimeToBeatNormallyMinutes: 2100,
            TimeToBeatCompletelyMinutes: 3600,
            Summary: "Lidere a Expedição 33 para deter a Pintora em um RPG por turnos com mecânicas reativas em tempo real.",
            Developer: "Sandfall Interactive"),
        new(
            IgdbId: 11169,
            Title: "Chrono Trigger",
            Slug: "chrono-trigger",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co3p7d.jpg",
            ReleaseYear: 1995,
            Genres: ["RPG", "Aventura"],
            Platforms: ["PC", "Super Nintendo", "Nintendo DS", "Mobile"],
            TimeToBeatHastilyMinutes: 1380,
            TimeToBeatNormallyMinutes: 1680,
            TimeToBeatCompletelyMinutes: 2460,
            Summary: "Viaje através das eras para salvar o futuro do planeta neste clássico absoluto dos JRPGs.",
            Developer: "Square"),
        new(
            IgdbId: 25076,
            Title: "Red Dead Redemption 2",
            Slug: "red-dead-redemption-2",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co1q1f.jpg",
            ReleaseYear: 2018,
            Genres: ["Aventura", "Shooter"],
            Platforms: ["PC", "PlayStation 4", "Xbox One"],
            TimeToBeatHastilyMinutes: 3000,
            TimeToBeatNormallyMinutes: 4920,
            TimeToBeatCompletelyMinutes: 10800,
            Summary: "Acompanhe Arthur Morgan e a gangue Van der Linde no crepúsculo da era dos fora-da-lei nos EUA.",
            Developer: "Rockstar Games"),
        new(
            IgdbId: 215206,
            Title: "Silent Hill 2",
            Slug: "silent-hill-2",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co891v.jpg",
            ReleaseYear: 2024,
            Genres: ["Aventura", "Puzzle"],
            Platforms: ["PC", "PlayStation 5"],
            TimeToBeatHastilyMinutes: 960,
            TimeToBeatNormallyMinutes: 1140,
            TimeToBeatCompletelyMinutes: 1860,
            Summary: "James Sunderland retorna à cidade enevoada de Silent Hill após receber uma carta de sua falecida esposa.",
            Developer: "Bloober Team"),
        new(
            IgdbId: 185258,
            Title: "Alan Wake 2",
            Slug: "alan-wake-2",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co6jar.jpg",
            ReleaseYear: 2023,
            Genres: ["Aventura", "Shooter"],
            Platforms: ["PC", "PlayStation 5", "Xbox Series X|S"],
            TimeToBeatHastilyMinutes: 1140,
            TimeToBeatNormallyMinutes: 1500,
            TimeToBeatCompletelyMinutes: 2100,
            Summary: "Uma investigação de assassinatos ritualísticos em Bright Falls conecta Saga Anderson ao escritor preso Alan Wake.",
            Developer: "Remedy Entertainment"),
        new(
            IgdbId: 204350,
            Title: "The Last of Us Part I",
            Slug: "the-last-of-us-part-i",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co5xex.jpg",
            ReleaseYear: 2022,
            Genres: ["Aventura", "Shooter"],
            Platforms: ["PC", "PlayStation 5"],
            TimeToBeatHastilyMinutes: 900,
            TimeToBeatNormallyMinutes: 1080,
            TimeToBeatCompletelyMinutes: 1440,
            Summary: "Joel e Ellie atravessam uma América devastada em uma das campanhas narrativas mais marcantes dos videogames.",
            Developer: "Naughty Dog"),
        new(
            IgdbId: 14593,
            Title: "Hollow Knight",
            Slug: "hollow-knight",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co1rgi.jpg",
            ReleaseYear: 2017,
            Genres: ["Indie", "Plataforma", "Aventura"],
            Platforms: ["PC", "Nintendo Switch", "PlayStation 4", "Xbox One"],
            TimeToBeatHastilyMinutes: 1620,
            TimeToBeatNormallyMinutes: 2460,
            TimeToBeatCompletelyMinutes: 3840,
            Summary: "Explore o vasto reino subterrâneo de Hallownest em um metroidvania desafiador desenhado à mão.",
            Developer: "Team Cherry"),
        new(
            IgdbId: 7599,
            Title: "Life is Strange",
            Slug: "life-is-strange",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co1r7f.jpg",
            ReleaseYear: 2015,
            Genres: ["Aventura", "Indie"],
            Platforms: ["PC", "PlayStation 4", "Xbox One", "Nintendo Switch"],
            TimeToBeatHastilyMinutes: 840,
            TimeToBeatNormallyMinutes: 1020,
            TimeToBeatCompletelyMinutes: 1140,
            Summary: "Max Caulfield descobre que pode voltar no tempo ao tentar salvar sua melhor amiga em Arcadia Bay.",
            Developer: "DONTNOD Entertainment"),
        new(
            IgdbId: 109462,
            Title: "Luigi's Mansion 3",
            Slug: "luigis-mansion-3",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co1q1f.jpg",
            ReleaseYear: 2019,
            Genres: ["Aventura", "Plataforma"],
            Platforms: ["Nintendo Switch"],
            TimeToBeatHastilyMinutes: 840,
            TimeToBeatNormallyMinutes: 1080,
            TimeToBeatCompletelyMinutes: 1440,
            Summary: "Luigi explora um hotel mal-assombrado andar por andar para resgatar Mario e seus amigos.",
            Developer: "Next Level Games")
    ];

    public Task<IReadOnlyList<CatalogGameDto>> SearchAsync(string query, CancellationToken ct)
    {
        var term = query?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(term))
        {
            return Task.FromResult<IReadOnlyList<CatalogGameDto>>([]);
        }

        IReadOnlyList<CatalogGameDto> matches = StubGames
            .Where(g =>
                g.Title.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                (g.Genres?.Any(genre => genre.Contains(term, StringComparison.OrdinalIgnoreCase)) ?? false))
            .ToList();

        return Task.FromResult(matches);
    }

    public Task<IReadOnlyList<GenreDiscoverySectionDto>> DiscoverByGenreAsync(CancellationToken ct)
    {
        var definitions = new (string Slug, string Name, string Tagline, string MatchGenre)[]
        {
            ("rpg", "RPG", "Mundos vastos, progressão profunda e histórias inesquecíveis", "RPG"),
            ("aventura", "Aventura", "Exploração narrativa, jornadas épicas e atmosferas marcantes", "Aventura"),
            ("shooter", "Shooter", "Campanhas cinematográficas de tiro em primeira e terceira pessoa", "Shooter"),
            ("indie", "Indie", "Pérolas autorais com direção de arte e mecânicas criativas", "Indie"),
            ("plataforma", "Plataforma", "Precisão, level design brilhante e clássicos modernos", "Plataforma")
        };

        IReadOnlyList<GenreDiscoverySectionDto> sections = definitions
            .Select(def => new GenreDiscoverySectionDto(
                def.Slug,
                def.Name,
                def.Tagline,
                StubGames
                    .Where(g => g.Genres?.Any(genre => string.Equals(genre, def.MatchGenre, StringComparison.OrdinalIgnoreCase)) == true)
                    .ToList()))
            .Where(section => section.Games.Count > 0)
            .ToList();

        return Task.FromResult(sections);
    }
}
