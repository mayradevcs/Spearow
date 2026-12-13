using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Community;

public static class GetCommunityStats
{
    public sealed record Response(
        int MemberCount,
        int TotalSessionsLogged,
        int TotalGamesCompleted);

    public static void MapEndpoint(IEndpointRouteBuilder routes)
    {
        routes.MapGet("/community/stats", HandleAsync)
            .RequireRateLimiting("api-read");
    }

    public static async Task<Ok<Response>> HandleAsync(
        AppDbContext db,
        CancellationToken ct)
    {
        var memberCount = await db.Users
            .AsNoTracking()
            .CountAsync(ct);

        var totalSessionsLogged = await db.GameProgressLogs
            .AsNoTracking()
            .CountAsync(ct);

        var totalGamesCompleted = await db.UserGameEntries
            .AsNoTracking()
            .CountAsync(e => e.Status == Domain.Enums.ShelfStatus.Finalizados, ct);

        return TypedResults.Ok(new Response(
            memberCount,
            totalSessionsLogged,
            totalGamesCompleted));
    }
}
