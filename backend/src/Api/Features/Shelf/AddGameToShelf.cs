using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Application.Abstractions;
using Application.Contracts;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

public static class AddGameToShelf
{
    public sealed record Request(
        [Range(1, int.MaxValue)] int IgdbId,
        [Required] string Title,
        [Required] string Slug,
        string? CoverUrl,
        int? ReleaseYear,
        IReadOnlyList<string>? Genres = null,
        IReadOnlyList<string>? OfficialPlatforms = null,
        int? TimeToBeatHastilyMinutes = null,
        int? TimeToBeatNormallyMinutes = null,
        int? TimeToBeatCompletelyMinutes = null,
        string? Summary = null,
        string? Developer = null,
        string? Platform = null,
        GameStatus Status = GameStatus.WantToPlay,
        int? CompletionYear = null,
        [MaxLength(UserGame.MaxCheckpointLength)] string? CheckpointNote = null,
        IReadOnlyList<string>? Themes = null,
        IReadOnlyList<string>? GameModes = null,
        [MaxLength(UserGame.MaxPlayedPlatformLength)] string? PlayedPlatform = null,
        IReadOnlyList<string>? Platforms = null,
        int? CompletedYear = null,
        CompletionTier? CompletionTier = null,
        int? VersionParent = null,
        string? FranchiseSlug = null,
        string? FranchiseName = null,
        DateTimeOffset? FirstReleaseDate = null);

    public sealed record Response(
        Guid Id,
        Guid GameId,
        int IgdbId,
        string Title,
        string Slug,
        string? CoverUrl,
        int? ReleaseYear,
        GameStatus Status,
        string? LastCheckpointNote,
        DateTimeOffset UpdatedAt,
        string Platform = "PC",
        IReadOnlyList<string>? Genres = null,
        IReadOnlyList<string>? OfficialPlatforms = null,
        int? TimeToBeatHastilyMinutes = null,
        int? TimeToBeatNormallyMinutes = null,
        int? TimeToBeatCompletelyMinutes = null,
        string? Summary = null,
        string? Developer = null,
        int? CompletionYear = null,
        IReadOnlyList<string>? Themes = null,
        IReadOnlyList<string>? GameModes = null,
        string? PlayedPlatform = null,
        IReadOnlyList<string>? Platforms = null,
        int? MainStoryMinutes = null,
        int? ExplorerMinutes = null,
        int? CompletionistMinutes = null,
        string? DurationSource = null,
        CompletionTier CompletionTier = Domain.Enums.CompletionTier.None,
        int ReplayCount = 0,
        IReadOnlyList<CampaignRunDto>? Runs = null,
        IReadOnlyList<string>? RegisteredPlatforms = null,
        string? FranchiseSlug = null,
        string? FranchiseName = null,
        DateTimeOffset? FirstReleaseDate = null,
        bool IsUnreleased = false);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPost("/shelf", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<Created<Response>, BadRequest<string>, Conflict<string>>> HandleAsync(
        Request request,
        ClaimsPrincipal user,
        AppDbContext db,
        IGameCatalogProvider catalogProvider,
        IGameDurationProvider durationProvider,
        TimeProvider timeProvider,
        ILoggerFactory loggerFactory,
        CancellationToken ct)
    {
        var rawUserId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(rawUserId, out var userId))
        {
            throw new UnauthorizedAccessException();
        }

        var (editionError, catalogGame) = await GameEditionRegistrationGuard.ValidateAndFetchAsync(
            request.IgdbId,
            request.Title,
            request.VersionParent,
            catalogProvider,
            ct,
            loggerFactory.CreateLogger("Api.Features.Shelf.AddGameToShelf"));
        if (editionError is not null)
        {
            return TypedResults.BadRequest(editionError);
        }

        try
        {
            var shouldMergeAggregatedPlatforms = catalogProvider.SupportsAggregatedPlatforms;
            var canonicalOfficialPlatforms = IgdbPlatformNormalizer.NormalizeLabels(request.OfficialPlatforms ?? request.Platforms);
            var effectiveOfficialPlatforms = shouldMergeAggregatedPlatforms
                ? IgdbPlatformNormalizer.MergeCanonical(canonicalOfficialPlatforms, catalogGame?.Platforms)
                : (canonicalOfficialPlatforms.Count > 0
                    ? canonicalOfficialPlatforms
                    : IgdbPlatformNormalizer.NormalizeLabels(catalogGame?.Platforms));
            var effectiveSummary = string.IsNullOrWhiteSpace(request.Summary) ? catalogGame?.Summary : request.Summary;
            var effectiveDeveloper = string.IsNullOrWhiteSpace(request.Developer) ? catalogGame?.Developer : request.Developer;
            var effectiveThemes = request.Themes is { Count: > 0 } ? request.Themes : catalogGame?.Themes;
            var effectiveGenres = request.Genres is { Count: > 0 } ? request.Genres : catalogGame?.Genres;
            var effectiveFranchiseSlug = !string.IsNullOrWhiteSpace(request.FranchiseSlug)
                ? request.FranchiseSlug
                : catalogGame?.FranchiseSlug;
            var effectiveFranchiseName = !string.IsNullOrWhiteSpace(request.FranchiseName)
                ? request.FranchiseName
                : catalogGame?.FranchiseName;

            var rawPlatform = request.PlayedPlatform ?? request.Platform;
            var canonicalPlayedPlatform = IgdbPlatformNormalizer.NormalizeOptionalUserPlatform(rawPlatform)
                ?? (string.IsNullOrWhiteSpace(rawPlatform) ? null : rawPlatform.Trim());
            var canonicalUserPlatform = canonicalPlayedPlatform ?? "PC";
            var effectiveCompletedYear = request.CompletedYear ?? request.CompletionYear;

            var now = timeProvider.GetUtcNow();
            var game = await db.Games.FirstOrDefaultAsync(g => g.IgdbId == request.IgdbId, ct);
            var effectiveFirstReleaseDate =
                catalogGame?.FirstReleaseDate ??
                request.FirstReleaseDate ??
                game?.FirstReleaseDate;

            Game.EnsureStatusAllowed(effectiveFirstReleaseDate, request.Status, now);

            if (game is null)
            {
                game = Game.Create(
                    request.IgdbId,
                    request.Title,
                    request.Slug,
                    request.CoverUrl,
                    request.ReleaseYear ?? catalogGame?.ReleaseYear,
                    effectiveGenres,
                    effectiveOfficialPlatforms,
                    request.TimeToBeatHastilyMinutes,
                    request.TimeToBeatNormallyMinutes,
                    request.TimeToBeatCompletelyMinutes,
                    effectiveSummary,
                    effectiveDeveloper,
                    effectiveThemes,
                    gameModes: null,
                    franchiseSlug: effectiveFranchiseSlug,
                    franchiseName: effectiveFranchiseName,
                    firstReleaseDate: effectiveFirstReleaseDate);
                db.Games.Add(game);
            }
            else
            {
                var updatedOfficialPlatforms = shouldMergeAggregatedPlatforms
                    ? IgdbPlatformNormalizer.MergeCanonical(game.OfficialPlatforms, effectiveOfficialPlatforms)
                    : effectiveOfficialPlatforms;

                game.UpdateMetadata(
                    request.CoverUrl,
                    request.ReleaseYear ?? catalogGame?.ReleaseYear,
                    effectiveGenres,
                    updatedOfficialPlatforms,
                    request.TimeToBeatHastilyMinutes,
                    request.TimeToBeatNormallyMinutes,
                    request.TimeToBeatCompletelyMinutes,
                    effectiveSummary,
                    effectiveDeveloper,
                    effectiveThemes,
                    gameModes: null,
                    franchiseSlug: effectiveFranchiseSlug,
                    franchiseName: effectiveFranchiseName,
                    firstReleaseDate: effectiveFirstReleaseDate);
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
                    now);
            }

            var existingUserGame = await db.UserGames
                .Include(ug => ug.Runs)
                .FirstOrDefaultAsync(ug => ug.UserId == userId && ug.GameId == game.Id, ct);

            UserGame userGame;
            if (existingUserGame is not null)
            {
                if (existingUserGame.HasRunOnPlatform(canonicalUserPlatform))
                {
                    return TypedResults.Conflict($"Este jogo já possui um registro na plataforma {canonicalUserPlatform}.");
                }

                var newRun = existingUserGame.AddRun(
                    canonicalUserPlatform,
                    request.Status,
                    request.CompletionTier,
                    effectiveCompletedYear,
                    now);
                db.CampaignRuns.Add(newRun);

                if (!string.IsNullOrWhiteSpace(request.CheckpointNote))
                {
                    existingUserGame.SyncLastCheckpointNote(request.CheckpointNote, now);
                }

                userGame = existingUserGame;
            }
            else
            {
                userGame = UserGame.Create(
                    userId,
                    game.Id,
                    now,
                    request.Status,
                    canonicalUserPlatform,
                    effectiveCompletedYear,
                    game.ReleaseYear,
                    request.CheckpointNote,
                    canonicalPlayedPlatform,
                    request.CompletionTier);
                db.UserGames.Add(userGame);
            }

            try
            {
                await db.SaveChangesAsync(ct);
            }
            catch (DbUpdateException)
            {
                return TypedResults.Conflict($"Este jogo já possui um registro na plataforma {canonicalUserPlatform}.");
            }

            var normalizedGamePlatforms = IgdbPlatformNormalizer.NormalizeLabels(game.OfficialPlatforms);
            var orderedRuns = userGame.Runs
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
                .ToList();
            var registeredPlatforms = orderedRuns
                .Select(r => r.Platform)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            var response = new Response(
                userGame.Id,
                game.Id,
                (int)game.IgdbId,
                game.Title,
                game.Slug,
                string.IsNullOrWhiteSpace(game.CoverUrl) ? null : game.CoverUrl,
                game.ReleaseYear == 0 ? null : game.ReleaseYear,
                userGame.Status,
                userGame.LastCheckpointNote,
                userGame.UpdatedAt,
                userGame.Platform,
                game.Genres,
                normalizedGamePlatforms,
                game.TimeToBeatHastilyMinutes,
                game.TimeToBeatNormallyMinutes,
                game.TimeToBeatCompletelyMinutes,
                game.Summary,
                game.Developer,
                userGame.CompletionYear,
                game.Themes,
                [],
                userGame.PlayedPlatform,
                normalizedGamePlatforms,
                game.MainStoryMinutes,
                game.ExplorerMinutes,
                game.CompletionistMinutes,
                game.DurationSource,
                userGame.CompletionTier,
                userGame.ReplayCount,
                orderedRuns,
                registeredPlatforms,
                game.FranchiseSlug,
                game.FranchiseName,
                game.FirstReleaseDate,
                game.IsUnreleased(now));

            return TypedResults.Created($"/api/shelf/{game.Id}", response);
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }
    }
}
