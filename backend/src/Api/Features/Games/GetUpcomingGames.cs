using Application.Contracts;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Api.Features.Games;

public static class GetUpcomingGames
{
    public sealed record Response(IReadOnlyList<CatalogGameDto> Items);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapGet("/games/upcoming", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-read");
    }

    public static async Task<Ok<Response>> HandleAsync(IGameCatalogProvider catalogProvider, CancellationToken ct) =>
        TypedResults.Ok(new Response(await catalogProvider.GetUpcomingAsync(ct)));
}
