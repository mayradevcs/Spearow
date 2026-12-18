using System.Security.Claims;
using Application.Abstractions;
using Application.Contracts;
using Domain.Enums;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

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

        var hasChanges = false;

        if (game.IgdbId > 0)
        {
            var cooldownKey = $"{IgdbCatalogService.PlatformSyncCooldownPrefix}{game.IgdbId}";
            if (!cache.TryGetValue(cooldownKey, out _))
            {
                try
                {
                    var fetched = await catalogProvider.GetByIdsAsync([(int)game.IgdbId], ct);
                    var dto = fetched.FirstOrDefault();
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
                            hasChanges = true;
                        }
                    }

                    cache.Set(cooldownKey, true, TimeSpan.FromHours(12));
                }
                catch (Exception ex) when (!ct.IsCancellationRequested)
                {
                    loggerFactory.CreateLogger("Api.Features.Games.GetGameDetails").LogWarning(
                        ex,
                        "Falha ao sincronizar plataformas na IGDB para o jogo {GameId} (IgdbId {IgdbId}).",
                        game.Id,
                        game.IgdbId);
                    cache.Set(cooldownKey, true, TimeSpan.FromMinutes(10));
                }
            }
        }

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
                timeProvider.GetUtcNow());

            hasChanges = true;
        }

        if (hasChanges)
        {
            await db.SaveChangesAsync(ct);
        }

        Guid? userGameId = null;
        var completionTier = CompletionTier.None;
        var runs = new List<CampaignRunDto>();
        var registeredPlatforms = new List<string>();

        var rawUserId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (Guid.TryParse(rawUserId, out var userId))
        {
            var ugInfo = await db.UserGames
                .AsNoTracking()
                .Where(ug => ug.UserId == userId && ug.GameId == game.Id)
                .Select(ug => new { ug.Id, ug.CompletionTier })
                .FirstOrDefaultAsync(ct);

            if (ugInfo is not null)
            {
                userGameId = ugInfo.Id;
                completionTier = ugInfo.CompletionTier;
                runs = await db.CampaignRuns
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

                registeredPlatforms = runs
                    .Select(r => r.Platform)
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();
            }
        }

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
            userGameId,
            completionTier,
            runs.Count(r => r.IsReplay),
            runs,
            registeredPlatforms,
            game.FirstReleaseDate,
            game.IsUnreleased(timeProvider.GetUtcNow()),
            game.FranchiseName,
            game.FranchiseName,
            null));
    }
}
