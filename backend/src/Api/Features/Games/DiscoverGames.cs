using Application.Abstractions;
using Application.Contracts;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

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
        IGameDurationProvider durationProvider,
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
            .GroupBy(g => g.IgdbId)
            .Select(grp => grp.First())
            .ToList();

        var igdbIds = distinctGames.Select(g => (long)g.IgdbId).ToList();
        var manualByIgdbId = igdbIds.Count == 0
            ? new Dictionary<long, (int? MainStoryMinutes, int? ExplorerMinutes, int? CompletionistMinutes, string? DurationSource)>()
            : (await db.Games
                .AsNoTracking()
                .Where(g => igdbIds.Contains(g.IgdbId) && g.DurationSource == "manual")
                .Select(g => new
                {
                    g.IgdbId,
                    g.MainStoryMinutes,
                    g.ExplorerMinutes,
                    g.CompletionistMinutes,
                    g.DurationSource
                })
                .ToListAsync(ct))
                .ToDictionary(
                    g => g.IgdbId,
                    g => (g.MainStoryMinutes, g.ExplorerMinutes, g.CompletionistMinutes, g.DurationSource));

        var resolvedByIgdbId = new Dictionary<int, CatalogGameDto>(distinctGames.Count);
        foreach (var game in distinctGames)
        {
            if (manualByIgdbId.TryGetValue(game.IgdbId, out var manual))
            {
                resolvedByIgdbId[game.IgdbId] = game with
                {
                    TimeToBeatHastilyMinutes = null,
                    TimeToBeatNormallyMinutes = null,
                    TimeToBeatCompletelyMinutes = null,
                    MainStoryMinutes = manual.MainStoryMinutes,
                    ExplorerMinutes = manual.ExplorerMinutes,
                    CompletionistMinutes = manual.CompletionistMinutes,
                    DurationSource = manual.DurationSource
                };
                continue;
            }

            var estimate = await durationProvider.ResolveAsync(
                game.IgdbId,
                game.Title,
                game.ReleaseYear,
                game.Developer,
                ct);

            resolvedByIgdbId[game.IgdbId] = estimate is not null
                ? game with
                {
                    TimeToBeatHastilyMinutes = null,
                    TimeToBeatNormallyMinutes = null,
                    TimeToBeatCompletelyMinutes = null,
                    MainStoryMinutes = estimate.MainStoryMinutes,
                    ExplorerMinutes = estimate.ExplorerMinutes,
                    CompletionistMinutes = estimate.CompletionistMinutes,
                    DurationSource = estimate.Source
                }
                : game;
        }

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
