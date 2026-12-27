using Application.Contracts;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Api.Features.Games;

public static class DiscoverGames
{
    public sealed record Response(IReadOnlyList<GenreDiscoverySectionDto> Sections);

    public static void MapEndpoint(IEndpointRouteBuilder routes)
    {
        routes.MapGet("/games/discover", HandleAsync)
            .RequireRateLimiting("api-read");
    }

    public static async Task<Ok<Response>> HandleAsync(
        AppDbContext db,
        IGameCatalogProvider catalogProvider,
        CancellationToken ct)
    {
        var sections = await catalogProvider.DiscoverByGenreAsync(ct);
        if (sections.Count == 0)
        {
            return TypedResults.Ok(new Response(sections));
        }

        var distinctGames = sections
            .SelectMany(s => s.Games)
            .Where(g => g.IgdbId > 0)
            .DistinctBy(g => g.IgdbId)
            .ToList();

        if (distinctGames.Count == 0)
        {
            return TypedResults.Ok(new Response(sections));
        }

        var enrichedGames = await StaffEdits.ApplyAsync(
            await LocalDurationEnricher.EnrichAsync(distinctGames, db, ct), db, ct);
        var resolvedByIgdbId = enrichedGames.ToDictionary(g => g.IgdbId);

        var enrichedSections = sections
            .Select(section => section with
            {
                Games = section.Games
                    .Select(g => resolvedByIgdbId.TryGetValue(g.IgdbId, out var resolved) ? resolved : g)
                    .ToList()
            })
            .ToList();

        return TypedResults.Ok(new Response(enrichedSections));
    }
}