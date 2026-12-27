using Domain.Services;
using Api.Features.Games;
using Application.Contracts;
using Domain.Entities;
using Infrastructure.ExternalApis.Igdb;

namespace Api.Features.Shelf;

public static partial class AddGameToShelf
{
    private static Response BuildResponse(Game game, UserGame userGame, DateTimeOffset now)
    {
        var normalizedGamePlatforms = PlatformNormalizer.NormalizeLabels(game.OfficialPlatforms);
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

        return new Response(
            userGame.Id,
            game.Id,
            game.IgdbId.ToIgdbInt(),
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
    }
}
