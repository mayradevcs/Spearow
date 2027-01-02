using Domain.Services;
using System.Security.Claims;
using Application.Contracts;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Games;

public static class GetGameDetails
{
    public sealed record Response(
        Guid Id,
        long IgdbId,
        string Title,
        string Slug,
        string? CoverUrl,
        int ReleaseYear,
        IReadOnlyList<string> Genres,
        IReadOnlyList<string> OfficialPlatforms,
        IReadOnlyList<string> Themes,
        string? Summary,
        string? Developer,
        int? MainStoryMinutes,
        int? ExplorerMinutes,
        int? CompletionistMinutes,
        string? DurationSource,
        DateTimeOffset? DurationSyncedAtUtc,
        Guid? UserGameId = null,
        CompletionTier CompletionTier = CompletionTier.None,
        int ReplayCount = 0,
        IReadOnlyList<CampaignRunDto>? Runs = null,
        IReadOnlyList<string>? RegisteredPlatforms = null,
        DateTimeOffset? FirstReleaseDate = null,
        bool IsUnreleased = false,
        string? FranchiseName = null,
        string? BannerUrl = null,
        IReadOnlyList<string>? GameModes = null);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapGet("/games/{gameId:guid}", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-read");
    }

    public static async Task<Results<Ok<Response>, NotFound>> HandleAsync(
        Guid gameId,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        ICatalogRefresh catalogRefresh,
        CancellationToken ct)
    {
        var game = await db.Games.AsNoTracking().FirstOrDefaultAsync(g => g.Id == gameId, ct);
        if (game is null)
        {
            return TypedResults.NotFound();
        }

        var now = timeProvider.GetUtcNow();
        catalogRefresh.Enqueue(game.Id);

        var progress = await LoadUserProgressAsync(user, game.Id, db, ct);

        return TypedResults.Ok(new Response(
            game.Id,
            game.IgdbId,
            game.Title,
            game.Slug,
            string.IsNullOrWhiteSpace(game.CoverUrl) ? null : game.CoverUrl,
            game.ReleaseYear,
            game.Genres,
            PlatformNormalizer.NormalizeLabels(game.OfficialPlatforms),
            game.Themes,
            game.Summary,
            game.Developer,
            game.MainStoryMinutes,
            game.ExplorerMinutes,
            game.CompletionistMinutes,
            game.DurationSource,
            game.DurationSyncedAtUtc,
            progress.UserGameId,
            progress.CompletionTier,
            progress.Runs.Count(r => r.IsReplay),
            progress.Runs,
            progress.RegisteredPlatforms,
            game.FirstReleaseDate,
            game.IsUnreleased(now),
            game.FranchiseName,
            game.BannerUrl,
            game.GameModes));
    }

    private static async Task<(
        Guid? UserGameId,
        CompletionTier CompletionTier,
        List<CampaignRunDto> Runs,
        List<string> RegisteredPlatforms)> LoadUserProgressAsync(
        ClaimsPrincipal user,
        Guid gameId,
        AppDbContext db,
        CancellationToken ct)
    {
        var rawUserId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(rawUserId, out var userId))
        {
            return (null, CompletionTier.None, [], []);
        }

        var ugInfo = await db.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == userId && ug.GameId == gameId)
            .Select(ug => new { ug.Id, ug.CompletionTier })
            .FirstOrDefaultAsync(ct);

        if (ugInfo is null)
        {
            return (null, CompletionTier.None, [], []);
        }

        var runs = await db.CampaignRuns
            .AsNoTracking()
            .Where(r => r.UserGameId == ugInfo.Id)
            .OrderBy(r => r.CreatedAtUtc)
            .ThenBy(r => r.Id)
            .Select(r => new CampaignRunDto(
                r.Id,
                r.Platform,
                r.Status,
                r.CompletionTier,
                r.CompletedYear,
                r.IsReplay,
                r.CreatedAtUtc,
                r.CompletedAtUtc))
            .ToListAsync(ct);

        var registeredPlatforms = runs
            .Select(r => r.Platform)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        return (ugInfo.Id, ugInfo.CompletionTier, runs, registeredPlatforms);
    }
}