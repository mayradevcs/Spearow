using System.Security.Claims;
using Application.Abstractions;
using Application.Contracts;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace Api.Features.Games;

public static class GetGameDetails
{
    private const string LoggerCategory = "Api.Features.Games.GetGameDetails";
    private static readonly TimeSpan PlatformSyncCooldown = TimeSpan.FromHours(12);
    private static readonly TimeSpan PlatformSyncErrorCooldown = TimeSpan.FromMinutes(10);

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
        string? CollectionName = null,
        int? CriticRating = null);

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
        IGameCatalogProvider catalogProvider,
        IGameDurationProvider durationProvider,
        TimeProvider timeProvider,
        IMemoryCache cache,
        ILoggerFactory loggerFactory,
        CancellationToken ct)
    {
        var game = await db.Games.FirstOrDefaultAsync(g => g.Id == gameId, ct);
        if (game is null)
        {
            return TypedResults.NotFound();
        }

        var now = timeProvider.GetUtcNow();
        var hasChanges = await TrySyncPlatformsAsync(game, catalogProvider, cache, loggerFactory, ct);

        if (game.NeedsDurationSync())
        {
            var estimate = await durationProvider.ResolveAsync(
                game.IgdbId,
                game.Title,
                game.ReleaseYear > 0 ? game.ReleaseYear : null,
                game.Developer,
                ct);

            game.ApplySyncedDurations(
                estimate?.MainStoryMinutes,
                estimate?.ExplorerMinutes,
                estimate?.CompletionistMinutes,
                estimate?.Source,
                now);

            hasChanges = true;
        }

        if (hasChanges)
        {
            await db.SaveChangesAsync(ct);
        }

        var progress = await LoadUserProgressAsync(user, game.Id, db, ct);

        return TypedResults.Ok(new Response(
            game.Id,
            game.IgdbId,
            game.Title,
            game.Slug,
            string.IsNullOrWhiteSpace(game.CoverUrl) ? null : game.CoverUrl,
            game.ReleaseYear,
            game.Genres,
            IgdbPlatformNormalizer.NormalizeLabels(game.OfficialPlatforms),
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
            game.FranchiseName,
            null));
    }

    private static async Task<bool> TrySyncPlatformsAsync(
        Game game,
        IGameCatalogProvider catalogProvider,
        IMemoryCache cache,
        ILoggerFactory loggerFactory,
        CancellationToken ct)
    {
        if (game.IgdbId <= 0 || game.IgdbId > int.MaxValue)
        {
            return false;
        }

        var cooldownKey = $"{IgdbCatalogService.PlatformSyncCooldownPrefix}{game.IgdbId}";
        if (cache.TryGetValue(cooldownKey, out _))
        {
            return false;
        }

        try
        {
            var fetched = await catalogProvider.GetByIdsAsync([(int)game.IgdbId], ct);
            var dto = fetched.FirstOrDefault();
            var updated = false;

            if (dto?.Platforms is { Count: > 0 })
            {
                var mergedPlatforms = IgdbPlatformNormalizer.MergeCanonical(
                    game.OfficialPlatforms,
                    dto.Platforms);

                if (mergedPlatforms.Count > 0 &&
                    !game.OfficialPlatforms.SequenceEqual(mergedPlatforms, StringComparer.OrdinalIgnoreCase))
                {
                    game.UpdateMetadata(
                        coverUrl: null,
                        releaseYear: null,
                        genres: null,
                        officialPlatforms: mergedPlatforms,
                        timeToBeatHastilyMinutes: null,
                        timeToBeatNormallyMinutes: null,
                        timeToBeatCompletelyMinutes: null,
                        summary: null,
                        developer: null);
                    updated = true;
                }
            }

            cache.Set(cooldownKey, true, PlatformSyncCooldown);
            return updated;
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            loggerFactory.CreateLogger(LoggerCategory).LogWarning(
                ex,
                "Falha ao sincronizar plataformas na IGDB para o jogo {GameId} (IgdbId {IgdbId}).",
                game.Id,
                game.IgdbId);
            cache.Set(cooldownKey, true, PlatformSyncErrorCooldown);
            return false;
        }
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