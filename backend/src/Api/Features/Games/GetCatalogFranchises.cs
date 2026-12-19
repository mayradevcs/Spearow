using Application.Contracts;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Games;

public static class GetCatalogFranchises
{
    private const int MaxFranchiseResults = 24;

    public sealed record FranchiseItemResponse(
        string Slug,
        string Name,
        int Count,
        string? CoverUrl);

    public sealed record UnresolvedFranchiseGame(
        Guid Id,
        long IgdbId,
        string Title);

    public sealed record BackfillResponse(
        int TotalMissingBefore,
        int UpdatedCount,
        IReadOnlyList<UnresolvedFranchiseGame> RemainingWithoutFranchise);

    public static void MapEndpoint(
        IEndpointRouteBuilder publicApi,
        IEndpointRouteBuilder protectedApi,
        bool enableBackfill = false)
    {
        publicApi.MapGet("/catalog/franchises", HandleAsync)
            .RequireRateLimiting("api-read");

        if (enableBackfill)
        {
            protectedApi.MapPost("/catalog/franchises/backfill", BackfillAsync)
                .RequireRateLimiting("api-write");
        }
    }

    public static async Task<Ok<IReadOnlyList<FranchiseItemResponse>>> HandleAsync(
        string? q,
        AppDbContext db,
        CancellationToken ct)
    {
        var query = q?.Trim();

        var rows = await db.Games
            .AsNoTracking()
            .Where(g => g.FranchiseSlug != null && g.FranchiseSlug != "" &&
                        g.FranchiseName != null && g.FranchiseName != "")
            .OrderBy(g => g.ReleaseYear)
            .ThenBy(g => g.Title)
            .Select(g => new
            {
                Slug = g.FranchiseSlug!,
                Name = g.FranchiseName!,
                g.CoverUrl
            })
            .ToListAsync(ct);

        IEnumerable<FranchiseItemResponse> grouped = rows
            .GroupBy(r => r.Slug, StringComparer.OrdinalIgnoreCase)
            .Select(g => new FranchiseItemResponse(
                Slug: g.Key.ToLowerInvariant(),
                Name: g.First().Name,
                Count: g.Count(),
                CoverUrl: g.Select(x => x.CoverUrl).FirstOrDefault(c => !string.IsNullOrWhiteSpace(c))));

        if (!string.IsNullOrWhiteSpace(query))
        {
            grouped = grouped.Where(item =>
                item.Name.Contains(query, StringComparison.OrdinalIgnoreCase) ||
                item.Slug.Contains(query, StringComparison.OrdinalIgnoreCase));
        }

        IReadOnlyList<FranchiseItemResponse> result = grouped
            .OrderByDescending(item => item.Count)
            .ThenBy(item => item.Name, StringComparer.OrdinalIgnoreCase)
            .Take(MaxFranchiseResults)
            .ToList();

        return TypedResults.Ok(result);
    }

    public static async Task<Ok<BackfillResponse>> BackfillAsync(
        AppDbContext db,
        IGameCatalogProvider catalogProvider,
        CancellationToken ct)
    {
        var missingGames = await db.Games
            .Where(g =>
                (g.FranchiseSlug == null || g.FranchiseSlug == "" ||
                 g.FranchiseName == null || g.FranchiseName == "") &&
                g.IgdbId > 0 &&
                g.IgdbId <= int.MaxValue)
            .ToListAsync(ct);

        if (missingGames.Count == 0)
        {
            return TypedResults.Ok(new BackfillResponse(0, 0, []));
        }

        var igdbIds = missingGames
            .Select(g => (int)g.IgdbId)
            .Distinct()
            .ToList();

        var fetched = await catalogProvider.GetByIdsAsync(igdbIds, ct);
        var byIgdbId = fetched
            .DistinctBy(x => x.IgdbId)
            .ToDictionary(x => x.IgdbId);

        var updatedCount = 0;
        var remaining = new List<UnresolvedFranchiseGame>();

        foreach (var game in missingGames)
        {
            if (byIgdbId.TryGetValue((int)game.IgdbId, out var dto) &&
                !string.IsNullOrWhiteSpace(dto.FranchiseSlug) &&
                !string.IsNullOrWhiteSpace(dto.FranchiseName))
            {
                game.UpdateMetadata(
                    coverUrl: null,
                    releaseYear: null,
                    genres: null,
                    officialPlatforms: null,
                    timeToBeatHastilyMinutes: null,
                    timeToBeatNormallyMinutes: null,
                    timeToBeatCompletelyMinutes: null,
                    summary: null,
                    developer: null,
                    themes: null,
                    gameModes: null,
                    franchiseSlug: dto.FranchiseSlug,
                    franchiseName: dto.FranchiseName);
                updatedCount++;
            }
            else
            {
                remaining.Add(new UnresolvedFranchiseGame(game.Id, game.IgdbId, game.Title));
            }
        }

        if (updatedCount > 0)
        {
            await db.SaveChangesAsync(ct);
        }

        return TypedResults.Ok(new BackfillResponse(
            TotalMissingBefore: missingGames.Count,
            UpdatedCount: updatedCount,
            RemainingWithoutFranchise: remaining));
    }
}