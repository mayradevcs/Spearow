using Api.Endpoints;
using Api.Features.Staff;
using System.Security.Claims;
using System.Text.Json;
using Application.Contracts;
using Application.DTOs;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Profile;

public static partial class CompleteOnboarding
{
    private const int MaxWantToPlayGames = 50;

    public sealed record OnboardingGameSeed(
        int IgdbId = 0,
        string Title = "",
        string? Slug = null,
        string? CoverUrl = null,
        int? ReleaseYear = null,
        DateTimeOffset? FirstReleaseDate = null,
        IReadOnlyList<string>? Genres = null,
        IReadOnlyList<string>? OfficialPlatforms = null,
        IReadOnlyList<string>? Platforms = null,
        string? FranchiseSlug = null,
        string? FranchiseName = null,
        Guid? GameId = null,
        string? Platform = null);

    public sealed record Request(
        string? DisplayName = null,
        string? Bio = null,
        string? FavoritePlatform = null,
        IReadOnlyList<string>? OwnedPlatforms = null,
        Guid? FavoriteGameId = null,
        string? FavoriteFranchiseSlug = null,
        string? FavoriteFranchiseName = null,
        Guid? GuiltyPleasureGameId = null,
        OnboardingGameSeed? FavoriteGame = null,
        OnboardingGameSeed? GuiltyPleasureGame = null,
        OnboardingGameSeed? PlayingNowGame = null,
        IReadOnlyList<OnboardingGameSeed>? WantToPlayGames = null,
        IReadOnlyList<Guid>? WantToPlayGameIds = null);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPost("/me/onboarding/complete", HandleAsync)
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<Ok<PlayerProfileDto>, BadRequest<string>, NotFound>> HandleAsync(
        HttpRequest httpRequest,
        ClaimsPrincipal user,
        AppDbContext db,
        IGameCatalogProvider catalogProvider,
        TimeProvider timeProvider,
        ILoggerFactory loggerFactory,
        CancellationToken ct)
    {
        if (await ReadRequestAsync(httpRequest, ct) is not { } request)
        {
            return TypedResults.BadRequest("Payload de onboarding inválido.");
        }

        var userId = EndpointHelpers.GetUserId(user);

        var player = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (player is null)
        {
            return TypedResults.NotFound();
        }

        var now = timeProvider.GetUtcNow();
        if ((request.DisplayName is not null || request.Bio is not null)
            && await Restrictions.SilencedUntilAsync(db, userId, now, ct) is { } until)
        {
            return TypedResults.BadRequest(Restrictions.SilencedMessage(until));
        }

        if (request.WantToPlayGames?.Count > MaxWantToPlayGames ||
            request.WantToPlayGameIds?.Count > MaxWantToPlayGames)
        {
            return TypedResults.BadRequest($"Envie no máximo {MaxWantToPlayGames} jogos em Quero Jogar.");
        }

        var catalogById = await FetchCatalogAsync(
            request,
            catalogProvider,
            loggerFactory.CreateLogger("Api.Features.Profile.CompleteOnboarding"),
            ct);

        try
        {
            var (favoriteGame, favoriteError) = await ResolveGameAsync(
                request.FavoriteGameId,
                request.FavoriteGame,
                "Jogo favorito não encontrado no catálogo.",
                db,
                catalogById,
                ct);
            if (favoriteError is not null)
            {
                return TypedResults.BadRequest(favoriteError);
            }

            var (guiltyPleasureGame, guiltyError) = await ResolveGameAsync(
                request.GuiltyPleasureGameId,
                request.GuiltyPleasureGame,
                "Guilty pleasure não encontrado no catálogo.",
                db,
                catalogById,
                ct);
            if (guiltyError is not null)
            {
                return TypedResults.BadRequest(guiltyError);
            }

            var shelfError = await AddOnboardingShelfAsync(request, player, now, db, catalogById, ct);
            if (shelfError is not null)
            {
                return TypedResults.BadRequest(shelfError);
            }

            player.CompleteOnboarding(
                now,
                request.DisplayName,
                request.Bio,
                request.FavoritePlatform,
                request.OwnedPlatforms,
                favoriteGame?.Id,
                request.FavoriteFranchiseSlug,
                request.FavoriteFranchiseName,
                guiltyPleasureGame?.Id);
            await db.SaveChangesAsync(ct);
        }
        catch (DomainException ex) when (ex.Refused is not null)
        {
            await SystemNotes.RefusedTextAsync(db, userId, ex.Refused, timeProvider.GetUtcNow(), ct);
            return TypedResults.BadRequest(ex.Message);
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }

        return TypedResults.Ok(await ProfileEndpoints.BuildProfileDtoAsync(db, player, timeProvider, ct));
    }

    private static async Task<Request?> ReadRequestAsync(HttpRequest httpRequest, CancellationToken ct)
    {
        using var reader = new StreamReader(httpRequest.Body, leaveOpen: true);
        var rawBody = await reader.ReadToEndAsync(ct);
        if (string.IsNullOrWhiteSpace(rawBody))
        {
            return new Request();
        }

        try
        {
            return JsonSerializer.Deserialize<Request>(rawBody, JsonSerializerOptions.Web) ?? new Request();
        }
        catch (JsonException)
        {
            return null;
        }
    }
}
