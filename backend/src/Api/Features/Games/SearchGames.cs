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
                g.ReleaseYear == 0 ? null : g.ReleaseYear))
            .Take(20)
            .ToListAsync(ct);

        if (localResults.Count >= 5)
        {
            return TypedResults.Ok(new Response(localResults));
        }

        var externalResults = await catalogProvider.SearchAsync(term, ct);
        var seenIgdbIds = localResults.Select(g => g.IgdbId).ToHashSet();
        var merged = new List<CatalogGameDto>(localResults);

        foreach (var item in externalResults)
        {
            if (seenIgdbIds.Add(item.IgdbId))
            {
                merged.Add(item);
            }
        }

        return TypedResults.Ok(new Response(merged));
    }
}
