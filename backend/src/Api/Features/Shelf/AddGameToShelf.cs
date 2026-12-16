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
        CompletionTier? CompletionTier = null);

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
        IReadOnlyList<string>? RegisteredPlatforms = null);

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
        IGameDurationProvider durationProvider,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var rawUserId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(rawUserId, out var userId))
        {
            throw new UnauthorizedAccessException();
        }

        try
        {
            var canonicalOfficialPlatforms = IgdbPlatformNormalizer.NormalizeLabels(request.OfficialPlatforms ?? request.Platforms);
            var rawPlatform = request.PlayedPlatform ?? request.Platform;
            var canonicalPlayedPlatform = IgdbPlatformNormalizer.NormalizeOptionalUserPlatform(rawPlatform)
                ?? (string.IsNullOrWhiteSpace(rawPlatform) ? null : rawPlatform.Trim());
            var canonicalUserPlatform = canonicalPlayedPlatform ?? "PC";
            var effectiveCompletedYear = request.CompletedYear ?? request.CompletionYear;

            var game = await db.Games.FirstOrDefaultAsync(g => g.IgdbId == request.IgdbId, ct);
            if (game is null)
            {
                game = Game.Create(
                    request.IgdbId,
                    request.Title,
                    request.Slug,
                    request.CoverUrl,
                    request.ReleaseYear,
                    request.Genres,
                    canonicalOfficialPlatforms,
                    request.TimeToBeatHastilyMinutes,
                    request.TimeToBeatNormallyMinutes,
                    request.TimeToBeatCompletelyMinutes,
                    request.Summary,
                    request.Developer,
                    request.Themes,
                    gameModes: null);
                db.Games.Add(game);
            }
            else
            {
                game.UpdateMetadata(
                    request.CoverUrl,
                    request.ReleaseYear,
                    request.Genres,
                    canonicalOfficialPlatforms,
                    request.TimeToBeatHastilyMinutes,
                    request.TimeToBeatNormallyMinutes,
                    request.TimeToBeatCompletelyMinutes,
                    request.Summary,
                    request.Developer,
                    request.Themes,
                    gameModes: null);
            }

            var now = timeProvider.GetUtcNow();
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
                registeredPlatforms);

            return TypedResults.Created($"/api/shelf/{game.Id}", response);
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }
    }
}
