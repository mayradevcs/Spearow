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

    public static void MapEndpoint(IEndpointRouteBuilder publicApi)
    {
        publicApi.MapGet("/catalog/franchises", HandleAsync)
            .CacheOutput(policy => policy.SetVaryByQuery("q").Expire(TimeSpan.FromMinutes(1)))
            .RequireRateLimiting("api-read");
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
}
