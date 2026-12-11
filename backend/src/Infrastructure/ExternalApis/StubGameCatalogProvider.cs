using Application.Contracts;

namespace Infrastructure.ExternalApis;

public sealed class StubGameCatalogProvider : IGameCatalogProvider
{
    private static readonly IReadOnlyList<CatalogGameDto> StubGames =
    [
        new(
            IgdbId: 215206,
            Title: "Silent Hill 2",
            Slug: "silent-hill-2",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co891v.jpg",
            ReleaseYear: 2024),
        new(
            IgdbId: 185258,
            Title: "Alan Wake 2",
            Slug: "alan-wake-2",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co6jar.jpg",
            ReleaseYear: 2023),
        new(
            IgdbId: 109462,
            Title: "Luigi's Mansion 3",
            Slug: "luigis-mansion-3",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co1q1f.jpg",
            ReleaseYear: 2019),
        new(
            IgdbId: 25076,
            Title: "Red Dead Redemption 2",
            Slug: "red-dead-redemption-2",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co1q1f.jpg",
            ReleaseYear: 2018),
        new(
            IgdbId: 7599,
            Title: "Life is Strange",
            Slug: "life-is-strange",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co1r7f.jpg",
            ReleaseYear: 2015),
        new(
            IgdbId: 204350,
            Title: "The Last of Us Part I",
            Slug: "the-last-of-us-part-i",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co5xex.jpg",
            ReleaseYear: 2022),
        new(
            IgdbId: 119133,
            Title: "Elden Ring",
            Slug: "elden-ring",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co4jni.jpg",
            ReleaseYear: 2022),
        new(
            IgdbId: 14593,
            Title: "Hollow Knight",
            Slug: "hollow-knight",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co1rgi.jpg",
            ReleaseYear: 2017),
        new(
            IgdbId: 250616,
            Title: "Clair Obscur: Expedition 33",
            Slug: "clair-obscur-expedition-33",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co8765.jpg",
            ReleaseYear: 2025),
        new(
            IgdbId: 11169,
            Title: "Chrono Trigger",
            Slug: "chrono-trigger",
            CoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co3p7d.jpg",
            ReleaseYear: 1995)
    ];

    public Task<IReadOnlyList<CatalogGameDto>> SearchAsync(string query, CancellationToken ct)
    {
        var term = query?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(term))
        {
            return Task.FromResult<IReadOnlyList<CatalogGameDto>>([]);
        }

        IReadOnlyList<CatalogGameDto> matches = StubGames
            .Where(g => g.Title.Contains(term, StringComparison.OrdinalIgnoreCase))
            .ToList();

        return Task.FromResult(matches);
    }
}
