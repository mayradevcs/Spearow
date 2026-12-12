using Application.Contracts;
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
        IGameCatalogProvider catalogProvider,
        CancellationToken ct)
    {
        var sections = await catalogProvider.DiscoverByGenreAsync(ct);
        return TypedResults.Ok(new Response(sections));
    }
}
