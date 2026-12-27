using System.Globalization;
using Application.DTOs;
using Domain.Entities;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Endpoints;

public static class CatalogEndpoints
{
    private const int DefaultPageSize = 50;
    private const int MaxPageSize = 100;

    public static void MapCatalogEndpoint(this RouteGroupBuilder api)
    {
        api.MapGet("/catalog", HandleAsync)
            .RequireRateLimiting("api-read");
    }

    private static async Task<Ok<List<CatalogListItemDto>>> HandleAsync(
        AppDbContext db,
        TimeProvider timeProvider,
        HttpResponse httpResponse,
        int page = 1,
        int pageSize = DefaultPageSize,
        CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, MaxPageSize);
        var now = timeProvider.GetUtcNow();

        var totalCount = await db.Games
            .AsNoTracking()
            .CountAsync(ct);

        var games = await db.Games
            .AsNoTracking()
            .OrderBy(g => g.Title)
            .ThenBy(g => g.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(g => new
            {
                g.Id,
                g.IgdbId,
                g.Title,
                g.CoverUrl,
                g.ReleaseYear,
                g.Genres,
                g.OfficialPlatforms,
                g.MainStoryMinutes,
                g.ExplorerMinutes,
                g.CompletionistMinutes,
                g.DurationSource,
                g.FirstReleaseDate
            })
            .ToListAsync(ct);

        var dtos = games
            .Select(g => new CatalogListItemDto(
                g.Id,
                g.IgdbId,
                g.Title,
                g.CoverUrl,
                g.ReleaseYear,
                g.Genres,
                g.OfficialPlatforms,
                Game.GetAvailableShelfPlatforms(g.OfficialPlatforms),
                g.MainStoryMinutes,
                g.ExplorerMinutes,
                g.CompletionistMinutes,
                g.DurationSource,
                g.FirstReleaseDate,
                IsUnreleased: g.FirstReleaseDate.HasValue && g.FirstReleaseDate.Value > now))
            .ToList();

        httpResponse.Headers["X-Total-Count"] = totalCount.ToString(CultureInfo.InvariantCulture);

        return TypedResults.Ok(dtos);
    }
}