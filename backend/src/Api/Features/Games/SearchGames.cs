using Application.Contracts;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Games;

public static class SearchGames
{
    public sealed record Response(IReadOnlyList<CatalogGameDto> Items);

    public static void MapEndpoint(IEndpointRouteBuilder routes)
    {
        routes.MapGet("/games/search", HandleAsync)
            .RequireRateLimiting("api-read");
    }

    public static async Task<Results<Ok<Response>, BadRequest<string>>> HandleAsync(
        string? q,
        AppDbContext db,
        IGameCatalogProvider catalogProvider,
        CancellationToken ct)
    {
        var term = q?.Trim() ?? string.Empty;
        if (term.Length < 2)
        {
            return TypedResults.BadRequest("A busca deve ter pelo menos 2 caracteres.");
        }

        var pattern = $"%{term}%";
        var localResults = await db.Games
            .AsNoTracking()
            .Where(g => EF.Functions.Like(g.Title, pattern))
            .OrderBy(g => g.Title)
            .Select(g => new CatalogGameDto(
                (int)g.IgdbId,
                g.Title,
                g.Slug,
                string.IsNullOrWhiteSpace(g.CoverUrl) ? null : g.CoverUrl,
                g.ReleaseYear == 0 ? null : g.ReleaseYear,
                g.Genres,
                g.OfficialPlatforms,
                g.TimeToBeatHastilyMinutes,
                g.TimeToBeatNormallyMinutes,
                g.TimeToBeatCompletelyMinutes,
                g.Summary,
                g.Developer))
            .Take(20)
            .ToListAsync(ct);

        var hasRichLocalResults = localResults.Count >= 5 &&
            localResults.All(g => (g.Genres?.Count ?? 0) > 0 && (g.Platforms?.Count ?? 0) > 0);
        if (hasRichLocalResults)
        {
            return TypedResults.Ok(new Response(localResults));
        }

        var externalResults = await catalogProvider.SearchAsync(term, ct);
        var byIgdbId = new Dictionary<int, CatalogGameDto>();
        var merged = new List<CatalogGameDto>();

        // Prefer external IGDB metadata (includes fresh genres, platforms, time-to-beat, summary)
        foreach (var item in externalResults)
        {
            if (byIgdbId.TryAdd(item.IgdbId, item))
            {
                merged.Add(item);
            }
        }

        foreach (var local in localResults)
        {
            if (byIgdbId.TryAdd(local.IgdbId, local))
            {
                merged.Add(local);
            }
        }

        return TypedResults.Ok(new Response(merged));
    }
}
