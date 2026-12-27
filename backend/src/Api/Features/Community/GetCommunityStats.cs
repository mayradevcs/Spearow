using Domain.Enums;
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
            .CacheOutput(policy => policy.Expire(TimeSpan.FromMinutes(1)))
            .RequireRateLimiting("api-read");
    }

    public static async Task<Ok<Response>> HandleAsync(
        AppDbContext db,
        CancellationToken ct)
    {
        var memberCount = await db.Users.CountAsync(ct);

        var totalSessionsLogged = await db.GameSessions.CountAsync(ct);

        var totalGamesCompleted = await db.UserGames
            .CountAsync(ug => ug.Status == GameStatus.Completed, ct);

        return TypedResults.Ok(new Response(
            memberCount,
            totalSessionsLogged,
            totalGamesCompleted));
    }
}