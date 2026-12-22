using System.Security.Claims;
using System.Text.Json;
using Application.DTOs;
using Domain.Entities;
using Domain.Exceptions;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Profile;

public static class CompleteOnboarding
{
    public sealed record OnboardingGameSeed(
        int IgdbId,
        string Title,
        string? Slug = null,
        string? CoverUrl = null,
        int? ReleaseYear = null,
        DateTimeOffset? FirstReleaseDate = null,
        IReadOnlyList<string>? Genres = null,
        IReadOnlyList<string>? OfficialPlatforms = null,
        IReadOnlyList<string>? Platforms = null,
        string? FranchiseSlug = null,
        string? FranchiseName = null);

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
        OnboardingGameSeed? GuiltyPleasureGame = null);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPost("/me/onboarding/complete", HandleAsync)
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<Ok<PlayerProfileDto>, BadRequest<string>, NotFound>> HandleAsync(
        HttpRequest httpRequest,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        Request request;
        using (var reader = new StreamReader(httpRequest.Body, leaveOpen: true))
        {
            var rawBody = await reader.ReadToEndAsync(ct);
            if (string.IsNullOrWhiteSpace(rawBody))
            {
                request = new Request();
            }
            else
            {
                try
                {
                    request = JsonSerializer.Deserialize<Request>(rawBody, JsonSerializerOptions.Web)
                              ?? new Request();
                }
                catch (JsonException)
                {
                    return TypedResults.BadRequest("Payload de onboarding inválido.");
                }
            }
        }

        var rawUserId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(rawUserId, out var userId))
        {
            throw new UnauthorizedAccessException();
        }

        var player = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (player is null)
        {
            return TypedResults.NotFound();
        }

        var (favoriteGameId, favoriteError) = await ResolveGameIdAsync(
            request.FavoriteGameId,
            request.FavoriteGame,
            "Jogo favorito não encontrado no catálogo.",
            db,
            ct);
        if (favoriteError is not null)
        {
            return TypedResults.BadRequest(favoriteError);
        }

        var (guiltyPleasureGameId, guiltyError) = await ResolveGameIdAsync(
            request.GuiltyPleasureGameId,
            request.GuiltyPleasureGame,
            "Guilty pleasure não encontrado no catálogo.",
            db,
            ct);
        if (guiltyError is not null)
        {
            return TypedResults.BadRequest(guiltyError);
        }

        try
        {
            player.CompleteOnboarding(
                timeProvider.GetUtcNow(),
                request.DisplayName,
                request.Bio,
                request.FavoritePlatform,
                request.OwnedPlatforms,
                favoriteGameId,
                request.FavoriteFranchiseSlug,
                request.FavoriteFranchiseName,
                guiltyPleasureGameId);
            await db.SaveChangesAsync(ct);
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }

        return TypedResults.Ok(await ProfileEndpoints.BuildProfileDtoAsync(db, player, timeProvider, ct));
    }

    private static async Task<(Guid? GameId, string? Error)> ResolveGameIdAsync(
        Guid? gameId,
        OnboardingGameSeed? seed,
        string notFoundMessage,
        AppDbContext db,
        CancellationToken ct)
    {
        if (gameId.HasValue)
        {
            var exists = await db.Games
                .AsNoTracking()
                .AnyAsync(g => g.Id == gameId.Value, ct);
            return exists ? (gameId.Value, null) : (null, notFoundMessage);
        }

        if (seed is null)
        {
            return (null, null);
        }

        if (seed.IgdbId <= 0 || string.IsNullOrWhiteSpace(seed.Title))
        {
            return (null, notFoundMessage);
        }

        var existing = db.Games.Local.FirstOrDefault(g => g.IgdbId == seed.IgdbId)
            ?? await db.Games.FirstOrDefaultAsync(g => g.IgdbId == seed.IgdbId, ct);

        if (existing is not null)
        {
            return (existing.Id, null);
        }

        var officialPlatforms = IgdbPlatformNormalizer.NormalizeLabels(seed.OfficialPlatforms ?? seed.Platforms);
        var effectiveSlug = string.IsNullOrWhiteSpace(seed.Slug) ? seed.Title : seed.Slug.Trim();
        var created = Game.Create(
            seed.IgdbId,
            seed.Title,
            effectiveSlug,
            seed.CoverUrl,
            seed.ReleaseYear,
            seed.Genres,
            officialPlatforms,
            franchiseSlug: seed.FranchiseSlug,
            franchiseName: seed.FranchiseName,
            firstReleaseDate: seed.FirstReleaseDate);
        db.Games.Add(created);
        return (created.Id, null);
    }
}
