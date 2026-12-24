using Api.Endpoints;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Application.Abstractions;
using Application.Contracts;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

public static partial class AddGameToShelf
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
        var userId = EndpointHelpers.GetUserId(user);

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
            var (game, now, canonicalUserPlatform, canonicalPlayedPlatform, effectiveCompletedYear) =
                await PrepareGameAsync(request, catalogGame, db, catalogProvider, durationProvider, timeProvider, ct);

            var existingUserGame = await db.UserGames
                .Include(ug => ug.Runs)
                .FirstOrDefaultAsync(ug => ug.UserId == userId && ug.GameId == game.Id, ct);

            UserGame userGame;
            if (existingUserGame is not null)
            {
                var newRun = existingUserGame.AddRun(
                    canonicalUserPlatform,
                    request.Status,
                    request.CompletionTier,
                    effectiveCompletedYear,
                    now,
                    game.ReleaseYear);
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

            userGame.AwardRunXp(game.MainStoryMinutes, game.ExplorerMinutes, game.CompletionistMinutes);

            try
            {
                await db.SaveChangesAsync(ct);
            }
            catch (DbUpdateException)
            {
                return TypedResults.Conflict("Este jogo foi adicionado à estante por outra requisição. Tente novamente.");
            }

            var response = BuildResponse(game, userGame, now);

            return TypedResults.Created($"/api/shelf/{game.Id}", response);
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }
    }
}
