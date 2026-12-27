using Application.Contracts;
using Infrastructure.Data;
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

    public static async Task<Ok<Response>> HandleAsync(
        IGameCatalogProvider catalogProvider, AppDbContext db, CancellationToken ct) =>
        TypedResults.Ok(new Response(await StaffEdits.ApplyAsync(
            await CurationFilter.ApplyAsync(await catalogProvider.GetUpcomingAsync(ct), db, ct), db, ct)));
}
