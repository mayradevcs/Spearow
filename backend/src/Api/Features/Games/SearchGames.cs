using System.Security.Claims;
using Application.Contracts;
using Domain.Entities;
using Domain.Services;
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
        TimeProvider timeProvider,
        ILoggerFactory loggerFactory,
        CancellationToken ct)
    {
        var term = q?.Trim() ?? string.Empty;
        if (term.Length < 2)
        {
            return TypedResults.BadRequest("A busca deve ter pelo menos 2 caracteres.");
        }

        var parsedQuery = IgdbSearchQueryParser.Parse(term);
        var localSearchTerm = parsedQuery.CleanedTerm.Length >= 2 ? parsedQuery.CleanedTerm : term;

        var now = timeProvider.GetUtcNow();
        var pattern = $"%{localSearchTerm}%";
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
                g.FirstReleaseDate,
                g.Genres,
                g.OfficialPlatforms,
                g.Summary,
                g.Developer,
                g.Themes,
                g.MainStoryMinutes,
                g.ExplorerMinutes,
                g.CompletionistMinutes,
                g.DurationSource,
                g.DurationSyncedAtUtc,
                g.FranchiseSlug,
                g.FranchiseName
            })
            .Take(30)
            .ToListAsync(ct);

        var localResults = localRows
            .Where(g => !GameEditionFilter.IsCommercialEditionTitle(g.Title))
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
                g.DurationSource,
                FranchiseSlug: g.FranchiseSlug,
                FranchiseName: g.FranchiseName,
                FirstReleaseDate: g.FirstReleaseDate,
                IsUnreleased: Game.IsReleaseDateInFuture(g.FirstReleaseDate, now),
                CollectionName: g.FranchiseName))
            .ToList();

        IReadOnlyList<CatalogGameDto> rawExternalResults;
        try
        {
            rawExternalResults = await catalogProvider.SearchAsync(term, ct);
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            var logger = loggerFactory.CreateLogger("Api.Features.Games.SearchGames");
            logger.LogWarning(
                ex,
                "Falha ao consultar o provedor externo de catálogo para '{Term}'. Usando fallback local ({LocalCount} jogos).",
                term,
                localResults.Count);
            rawExternalResults = Array.Empty<CatalogGameDto>();
        }
        var externalResults = rawExternalResults
            .Where(IsEligibleExternalItem)
            .Select(item => item with
            {
                IsUnreleased = Game.IsReleaseDateInFuture(item.FirstReleaseDate, now) ||
                               (item.FirstReleaseDate is null && item.IsUnreleased)
            })
            .ToList();
        var externalByIgdbId = externalResults
            .Where(e => e.IgdbId > 0)
            .GroupBy(e => e.IgdbId)
            .ToDictionary(g => g.Key, g => g.First());

        var merged = new List<CatalogGameDto>();
        var seenIgdbIds = new HashSet<int>();
        var seenTitleKeys = new HashSet<string>(StringComparer.Ordinal);
        var seenSlugs = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        // Keep local games first so shelf entries (and their badges/runs) are never lost or duplicated
        foreach (var local in localResults)
        {
            var titleKey = BuildTitleDedupeKey(local.Title, local.ReleaseYear);
            var slug = local.Slug?.Trim() ?? string.Empty;

            if (local.IgdbId > 0 && !seenIgdbIds.Add(local.IgdbId))
            {
                continue;
            }
            if (!string.IsNullOrEmpty(titleKey) && !seenTitleKeys.Add(titleKey))
            {
                continue;
            }
            if (!string.IsNullOrEmpty(slug) && !seenSlugs.Add(slug))
            {
                continue;
            }

            var enrichedLocal = externalByIgdbId.TryGetValue(local.IgdbId, out var extMatch)
                ? MergeLocalWithExternalMetadata(local, extMatch, now)
                : local;

            merged.Add(enrichedLocal);
        }

        foreach (var item in externalResults)
        {
            var titleKey = BuildTitleDedupeKey(item.Title, item.ReleaseYear);
            var slug = item.Slug?.Trim() ?? string.Empty;

            if (item.IgdbId > 0 && seenIgdbIds.Contains(item.IgdbId))
            {
                continue;
            }
            if (!string.IsNullOrEmpty(titleKey) && seenTitleKeys.Contains(titleKey))
            {
                continue;
            }
            if (!string.IsNullOrEmpty(slug) && seenSlugs.Contains(slug))
            {
                continue;
            }

            if (item.IgdbId > 0) seenIgdbIds.Add(item.IgdbId);
            if (!string.IsNullOrEmpty(titleKey)) seenTitleKeys.Add(titleKey);
            if (!string.IsNullOrEmpty(slug)) seenSlugs.Add(slug);

            merged.Add(item);
        }

        if (parsedQuery.HasRemakeIntent && merged.Count > 1)
        {
            merged = merged
                .OrderBy(item =>
                {
                    if (item.GameType == 8) return 0;
                    if (item.Title.Contains("remake", StringComparison.OrdinalIgnoreCase)) return 1;
                    return 2;
                })
                .ToList();
        }

        var enrichedMerged = await LocalDurationEnricher.EnrichAsync(merged, db, ct);
        var withRunsMerged = await EnrichUserRunsAsync(enrichedMerged, user, db, ct);

        return TypedResults.Ok(new Response(withRunsMerged));
    }

    private static bool IsEligibleExternalItem(CatalogGameDto item)
    {
        if (item.VersionParentId is > 0)
        {
            return false;
        }

        if (item.GameType.HasValue && !GameEditionFilter.IsAllowedIgdbGameType(item.GameType.Value))
        {
            return false;
        }

        return !GameEditionFilter.IsCommercialEditionTitle(item.Title);
    }

    private static string BuildTitleDedupeKey(string? title, int? releaseYear)
    {
        var titleKey = GameEditionFilter.NormalizeTitleKey(title);
        return string.IsNullOrEmpty(titleKey)
            ? string.Empty
            : $"{titleKey}|{releaseYear?.ToString() ?? "unknown"}";
    }

    private static CatalogGameDto MergeLocalWithExternalMetadata(
        CatalogGameDto local,
        CatalogGameDto external,
        DateTimeOffset now)
    {
        var effectiveFirstReleaseDate = local.FirstReleaseDate ?? external.FirstReleaseDate;
        return local with
        {
            CoverUrl = string.IsNullOrWhiteSpace(local.CoverUrl) ? external.CoverUrl : local.CoverUrl,
            ReleaseYear = local.ReleaseYear ?? external.ReleaseYear,
            FirstReleaseDate = effectiveFirstReleaseDate,
            IsUnreleased = Game.IsReleaseDateInFuture(effectiveFirstReleaseDate, now),
            Genres = local.Genres is { Count: > 0 } ? local.Genres : external.Genres,
            Platforms = IgdbPlatformNormalizer.MergeCanonical(local.Platforms, external.Platforms),
            Summary = string.IsNullOrWhiteSpace(local.Summary) ? external.Summary : local.Summary,
            Developer = string.IsNullOrWhiteSpace(local.Developer) ? external.Developer : local.Developer,
            Themes = local.Themes is { Count: > 0 } ? local.Themes : external.Themes,
            GameType = local.GameType ?? external.GameType,
            FranchiseSlug = string.IsNullOrWhiteSpace(local.FranchiseSlug) ? external.FranchiseSlug : local.FranchiseSlug,
            FranchiseName = string.IsNullOrWhiteSpace(local.FranchiseName) ? external.FranchiseName : local.FranchiseName,
            CriticRating = local.CriticRating ?? external.CriticRating,
            CollectionName = string.IsNullOrWhiteSpace(local.CollectionName) ? external.CollectionName : local.CollectionName
        };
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

}
