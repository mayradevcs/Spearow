using System.Security.Claims;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

public static class GetMyShelf
{
    public sealed record Response(
        Guid GameId,
        int IgdbId,
        string Title,
        string Slug,
        string? CoverUrl,
        GameStatus Status,
        string? LastCheckpointNote,
        DateTimeOffset UpdatedAt,
        int ReleaseYear = 0,
        IReadOnlyList<string>? Genres = null,
        int TotalMinutes = 0,
        int SessionCount = 0,
        string Platform = "PC",
        IReadOnlyList<string>? OfficialPlatforms = null,
        int? TimeToBeatHastilyMinutes = null,
        int? TimeToBeatNormallyMinutes = null,
        int? TimeToBeatCompletelyMinutes = null,
        string? Summary = null,
        string? Developer = null);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapGet("/shelf", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-read");
    }

    public static async Task<Ok<List<Response>>> HandleAsync(
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct)
    {
        var rawUserId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(rawUserId, out var userId))
        {
            throw new UnauthorizedAccessException();
        }

        var sessionAggregates = await db.GameSessions
            .AsNoTracking()
            .Where(s => s.UserId == userId)
            .GroupBy(s => s.GameId)
            .Select(group => new
            {
                GameId = group.Key,
                TotalMinutes = group.Sum(s => s.DurationMinutes),
                SessionCount = group.Count()
            })
            .ToDictionaryAsync(x => x.GameId, ct);

        var joined = await db.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == userId)
            .Join(
                db.Games.AsNoTracking(),
                ug => ug.GameId,
                g => g.Id,
                (ug, g) => new
                {
                    ug.GameId,
                    IgdbId = (int)g.IgdbId,
                    g.Title,
                    g.Slug,
                    CoverUrl = string.IsNullOrWhiteSpace(g.CoverUrl) ? null : g.CoverUrl,
                    ug.Status,
                    ug.LastCheckpointNote,
                    ug.UpdatedAt,
                    ug.Platform,
                    g.ReleaseYear,
                    g.Genres,
                    g.OfficialPlatforms,
                    g.TimeToBeatHastilyMinutes,
                    g.TimeToBeatNormallyMinutes,
                    g.TimeToBeatCompletelyMinutes,
                    g.Summary,
                    g.Developer
                })
            .ToListAsync(ct);

        var items = joined
            .OrderByDescending(x => x.UpdatedAt)
            .Select(x =>
            {
                sessionAggregates.TryGetValue(x.GameId, out var agg);
                return new Response(
                    x.GameId,
                    x.IgdbId,
                    x.Title,
                    x.Slug,
                    x.CoverUrl,
                    x.Status,
                    x.LastCheckpointNote,
                    x.UpdatedAt,
                    x.ReleaseYear,
                    x.Genres,
                    agg?.TotalMinutes ?? 0,
                    agg?.SessionCount ?? 0,
                    string.IsNullOrWhiteSpace(x.Platform) ? "PC" : x.Platform,
                    x.OfficialPlatforms,
                    x.TimeToBeatHastilyMinutes,
                    x.TimeToBeatNormallyMinutes,
                    x.TimeToBeatCompletelyMinutes,
                    x.Summary,
                    x.Developer);
            })
            .ToList();

        return TypedResults.Ok(items);
    }
}
