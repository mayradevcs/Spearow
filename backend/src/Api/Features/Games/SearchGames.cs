using System.Security.Claims;
using Application.Abstractions;
using Application.Contracts;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Games;

public static class SearchGames
{
    public sealed record Response(IReadOnlyList<CatalogGameDto> Items);

    public static void MapEndpoint(IEndpointRouteBuilder routes)
    {
        routes.MapGet("/games/search", HandleAsync)
            .RequireRateLimiting("api-read");
    }

    public static async Task<Results<Ok<Response>, BadRequest<string>>> HandleAsync(
        string? q,
        ClaimsPrincipal user,
        AppDbContext db,
        IGameCatalogProvider catalogProvider,
        IGameDurationProvider durationProvider,
        CancellationToken ct)
    {
        var term = q?.Trim() ?? string.Empty;
        if (term.Length < 2)
        {
            return TypedResults.BadRequest("A busca deve ter pelo menos 2 caracteres.");
        }

        var pattern = $"%{term}%";
        var localRows = await db.Games
            .AsNoTracking()
            .Where(g => EF.Functions.Like(g.Title, pattern) ||
                        (g.Developer != null && EF.Functions.Like(g.Developer, pattern)))
            .OrderBy(g => g.Title)
            .Select(g => new
            {
                IgdbId = (int)g.IgdbId,
                g.Title,
                g.Slug,
                CoverUrl = string.IsNullOrWhiteSpace(g.CoverUrl) ? null : g.CoverUrl,
                ReleaseYear = g.ReleaseYear == 0 ? (int?)null : g.ReleaseYear,
                g.Genres,
                g.OfficialPlatforms,
                g.Summary,
                g.Developer,
                g.Themes,
                g.MainStoryMinutes,
                g.ExplorerMinutes,
                g.CompletionistMinutes,
                g.DurationSource,
                g.DurationSyncedAtUtc
            })
            .Take(20)
            .ToListAsync(ct);

        var syncedLocalIgdbIds = localRows
            .Where(g => g.DurationSyncedAtUtc is not null &&
                        !(string.Equals(g.DurationSource, "igdb", StringComparison.OrdinalIgnoreCase) &&
                          g.MainStoryMinutes is null))
            .Select(g => g.IgdbId)
            .ToHashSet();

        var localResults = localRows
            .Select(g => new CatalogGameDto(
                g.IgdbId,
                g.Title,
                g.Slug,
                g.CoverUrl,
                g.ReleaseYear,
                g.Genres,
                IgdbPlatformNormalizer.NormalizeLabels(g.OfficialPlatforms),
                null,
                null,
                null,
                g.Summary,
                g.Developer,
                g.Themes,
                Array.Empty<string>(),
                g.MainStoryMinutes,
                g.ExplorerMinutes,
                g.CompletionistMinutes,
                g.DurationSource))
            .ToList();

        var hasRichLocalResults = localResults.Count >= 5 &&
            localResults.All(g => (g.Genres?.Count ?? 0) > 0 && (g.Platforms?.Count ?? 0) > 0);
        if (hasRichLocalResults)
        {
            var enrichedLocal = await EnrichDurationsAsync(
                localResults,
                db,
                durationProvider,
                syncedLocalIgdbIds,
                ct);
            var withRunsLocal = await EnrichUserRunsAsync(enrichedLocal, user, db, ct);
            return TypedResults.Ok(new Response(withRunsLocal));
        }

        var externalResults = await catalogProvider.SearchAsync(term, ct);
        var byIgdbId = new Dictionary<int, CatalogGameDto>();
        var merged = new List<CatalogGameDto>();

        // Prefer external IGDB metadata (includes fresh genres, platforms, summary)
        foreach (var item in externalResults)
        {
            if (byIgdbId.TryAdd(item.IgdbId, item))
            {
                merged.Add(item);
            }
        }

        foreach (var local in localResults)
        {
            if (byIgdbId.TryAdd(local.IgdbId, local))
            {
                merged.Add(local);
            }
        }

        var enrichedMerged = await EnrichDurationsAsync(
            merged,
            db,
            durationProvider,
            syncedLocalIgdbIds,
            ct);
        var withRunsMerged = await EnrichUserRunsAsync(enrichedMerged, user, db, ct);

        return TypedResults.Ok(new Response(withRunsMerged));
    }

    private static async Task<IReadOnlyList<CatalogGameDto>> EnrichUserRunsAsync(
        IReadOnlyList<CatalogGameDto> items,
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct)
    {
        if (items.Count == 0)
        {
            return items;
        }

        var rawUserId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(rawUserId, out var userId))
        {
            return items
                .Select(i => i with
                {
                    Runs = Array.Empty<CampaignRunDto>(),
                    RegisteredPlatforms = Array.Empty<string>()
                })
                .ToList();
        }

        var igdbIds = items
            .Where(i => i.IgdbId > 0)
            .Select(i => (long)i.IgdbId)
            .Distinct()
            .ToList();

        if (igdbIds.Count == 0)
        {
            return items;
        }

        var userGames = await db.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == userId)
            .Join(
                db.Games.AsNoTracking().Where(g => igdbIds.Contains(g.IgdbId)),
                ug => ug.GameId,
                g => g.Id,
                (ug, g) => new { UserGameId = ug.Id, IgdbId = (int)g.IgdbId })
            .ToListAsync(ct);

        if (userGames.Count == 0)
        {
            return items
                .Select(i => i with
                {
                    Runs = Array.Empty<CampaignRunDto>(),
                    RegisteredPlatforms = Array.Empty<string>()
                })
                .ToList();
        }

        var userGameIds = userGames.Select(x => x.UserGameId).Distinct().ToList();
        var runsByUserGameId = (await db.CampaignRuns
            .AsNoTracking()
            .Where(r => userGameIds.Contains(r.UserGameId))
            .OrderBy(r => r.CreatedAtUtc)
            .ThenBy(r => r.Id)
            .Select(r => new
            {
                r.UserGameId,
                Dto = new CampaignRunDto(
                    r.Id,
                    r.Platform,
                    r.Status,
                    r.CompletionTier,
                    r.CompletedYear,
                    r.IsReplay,
                    r.CreatedAtUtc,
                    r.CompletedAtUtc)
            })
            .ToListAsync(ct))
            .GroupBy(x => x.UserGameId)
            .ToDictionary(g => g.Key, g => (IReadOnlyList<CampaignRunDto>)g.Select(x => x.Dto).ToList());

        var byIgdb = userGames.ToDictionary(
            x => x.IgdbId,
            x => (
                x.UserGameId,
                Runs: runsByUserGameId.TryGetValue(x.UserGameId, out var r) ? r : Array.Empty<CampaignRunDto>()));

        return items
            .Select(item =>
            {
                if (!byIgdb.TryGetValue(item.IgdbId, out var match))
                {
                    return item with
                    {
                        Runs = Array.Empty<CampaignRunDto>(),
                        RegisteredPlatforms = Array.Empty<string>()
                    };
                }

                var registeredPlatforms = match.Runs
                    .Select(r => r.Platform)
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();

                return item with
                {
                    UserGameId = match.UserGameId,
                    Runs = match.Runs,
                    RegisteredPlatforms = registeredPlatforms
                };
            })
            .ToList();
    }

    private static async Task<IReadOnlyList<CatalogGameDto>> EnrichDurationsAsync(
        IReadOnlyList<CatalogGameDto> items,
        AppDbContext db,
        IGameDurationProvider durationProvider,
        HashSet<int> syncedLocalIgdbIds,
        CancellationToken ct)
    {
        if (items.Count == 0)
        {
            return items;
        }

        var igdbIds = items
            .Where(i => i.IgdbId > 0)
            .Select(i => (long)i.IgdbId)
            .Distinct()
            .ToList();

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

        var enriched = new List<CatalogGameDto>(items.Count);
        foreach (var item in items)
        {
            if (manualByIgdbId.TryGetValue(item.IgdbId, out var manual))
            {
                enriched.Add(item with
                {
                    TimeToBeatHastilyMinutes = null,
                    TimeToBeatNormallyMinutes = null,
                    TimeToBeatCompletelyMinutes = null,
                    MainStoryMinutes = manual.MainStoryMinutes,
                    ExplorerMinutes = manual.ExplorerMinutes,
                    CompletionistMinutes = manual.CompletionistMinutes,
                    DurationSource = manual.DurationSource
                });
                continue;
            }

            if (syncedLocalIgdbIds.Contains(item.IgdbId) && item.DurationSource is not null)
            {
                enriched.Add(item with
                {
                    TimeToBeatHastilyMinutes = null,
                    TimeToBeatNormallyMinutes = null,
                    TimeToBeatCompletelyMinutes = null
                });
                continue;
            }

            var estimate = await durationProvider.ResolveAsync(
                item.IgdbId,
                item.Title,
                item.ReleaseYear,
                item.Developer,
                ct);

            if (estimate is not null)
            {
                enriched.Add(item with
                {
                    TimeToBeatHastilyMinutes = null,
                    TimeToBeatNormallyMinutes = null,
                    TimeToBeatCompletelyMinutes = null,
                    MainStoryMinutes = estimate.MainStoryMinutes,
                    ExplorerMinutes = estimate.ExplorerMinutes,
                    CompletionistMinutes = estimate.CompletionistMinutes,
                    DurationSource = estimate.Source
                });
            }
            else
            {
                enriched.Add(item);
            }
        }

        return enriched;
    }
}
