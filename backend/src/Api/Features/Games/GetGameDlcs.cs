using Domain.Entities;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Games;

public static class GetGameDlcs
{
    public sealed record Item(long IgdbId, string Name, string? CoverUrl, int? ReleaseYear);

    public sealed record Response(IReadOnlyList<Item> Items);

    public sealed record Count(long IgdbId, int Total);

    public sealed record CountsResponse(IReadOnlyList<Count> Items);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapGet("/games/dlcs", CountAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-read");

        group.MapGet("/games/dlcs/{igdbId:long}", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-read");
    }

    public static async Task<Ok<Response>> HandleAsync(long igdbId, AppDbContext db, CancellationToken ct)
    {
        var items = await db.Dlcs.AsNoTracking()
            .Where(d => (d.ParentIgdbId == igdbId || d.AlsoInIgdbIds.Contains(igdbId))
                && d.Kind == DlcKind.Campaign
                && !d.IsHidden)
            .OrderBy(d => d.ReleaseYear)
            .ThenBy(d => d.Name)
            .Select(d => new Item(d.IgdbId, d.Name, d.CoverUrl, d.ReleaseYear))
            .ToListAsync(ct);

        return TypedResults.Ok(new Response(items));
    }

    /// <summary>Quantas expansões cada jogo tem, de uma vez só, para o selo dos cards.</summary>
    public static async Task<Ok<CountsResponse>> CountAsync(AppDbContext db, CancellationToken ct)
    {
        var rows = await db.Dlcs.AsNoTracking()
            .Where(d => d.Kind == DlcKind.Campaign && !d.IsHidden)
            .Select(d => new { d.ParentIgdbId, d.AlsoInIgdbIds })
            .ToListAsync(ct);
        var items = rows
            .SelectMany(r => r.AlsoInIgdbIds.Prepend(r.ParentIgdbId))
            .CountBy(id => id)
            .Select(c => new Count(c.Key, c.Value))
            .ToList();

        return TypedResults.Ok(new CountsResponse(items));
    }
}
