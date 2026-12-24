using Api.Endpoints;
using System.Security.Claims;
using System.Text.Json;
using Api.Features.Shelf;
using Application.Contracts;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using CatalogGameDto = Application.Contracts.CatalogGameDto;

namespace Api.Features.Profile;

public static class CompleteOnboarding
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

        var userId = EndpointHelpers.GetUserId(user);

        var player = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (player is null)
        {
            return TypedResults.NotFound();
        }

        var now = timeProvider.GetUtcNow();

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

            var hasShelfInputs =
                request.PlayingNowGame is not null ||
                request.WantToPlayGames is { Count: > 0 } ||
                request.WantToPlayGameIds is { Count: > 0 };

            if (hasShelfInputs)
            {
                var existingShelfGameIds = (await db.UserGames
                    .AsNoTracking()
                    .Where(ug => ug.UserId == userId)
                    .Select(ug => ug.GameId)
                    .ToListAsync(ct))
                    .ToHashSet();

                if (request.PlayingNowGame is not null)
                {
                    var (playingGame, playingError) = await ResolveGameAsync(
                        request.PlayingNowGame.GameId,
                        request.PlayingNowGame,
                        "Jogo de Jogando Agora não encontrado no catálogo.",
                        db,
                        catalogById,
                        ct);
                    if (playingError is not null)
                    {
                        return TypedResults.BadRequest(playingError);
                    }

                    if (playingGame is not null)
                    {
                        AddShelfEntryIfMissing(
                            userId,
                            playingGame,
                            GameStatus.Playing,
                            request.PlayingNowGame,
                            request,
                            player,
                            now,
                            existingShelfGameIds,
                            db);
                    }
                }

                if (request.WantToPlayGames is { Count: > 0 })
                {
                    foreach (var wantSeed in request.WantToPlayGames)
                    {
                        var (wantGame, wantError) = await ResolveGameAsync(
                            wantSeed.GameId,
                            wantSeed,
                            "Jogo de Quero Jogar não encontrado no catálogo.",
                            db,
                            catalogById,
                            ct);
                        if (wantError is not null)
                        {
                            return TypedResults.BadRequest(wantError);
                        }

                        if (wantGame is not null)
                        {
                            AddShelfEntryIfMissing(
                                userId,
                                wantGame,
                                GameStatus.WantToPlay,
                                wantSeed,
                                request,
                                player,
                                now,
                                existingShelfGameIds,
                                db);
                        }
                    }
                }

                if (request.WantToPlayGameIds is { Count: > 0 })
                {
                    foreach (var wantGameId in request.WantToPlayGameIds)
                    {
                        var (wantGame, wantError) = await ResolveGameAsync(
                            wantGameId,
                            null,
                            "Jogo de Quero Jogar não encontrado no catálogo.",
                            db,
                            catalogById,
                            ct);
                        if (wantError is not null)
                        {
                            return TypedResults.BadRequest(wantError);
                        }

                        if (wantGame is not null)
                        {
                            AddShelfEntryIfMissing(
                                userId,
                                wantGame,
                                GameStatus.WantToPlay,
                                null,
                                request,
                                player,
                                now,
                                existingShelfGameIds,
                                db);
                        }
                    }
                }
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
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }

        return TypedResults.Ok(await ProfileEndpoints.BuildProfileDtoAsync(db, player, timeProvider, ct));
    }

    private static async Task<IReadOnlyDictionary<int, CatalogGameDto>> FetchCatalogAsync(
        Request request,
        IGameCatalogProvider catalogProvider,
        ILogger logger,
        CancellationToken ct)
    {
        var igdbIds = new[] { request.FavoriteGame, request.GuiltyPleasureGame, request.PlayingNowGame }
            .Concat(request.WantToPlayGames ?? [])
            .Where(seed => seed is { IgdbId: > 0 })
            .Select(seed => seed!.IgdbId)
            .Distinct()
            .ToList();
        if (igdbIds.Count == 0)
        {
            return new Dictionary<int, CatalogGameDto>();
        }

        try
        {
            var matches = await catalogProvider.GetByIdsAsync(igdbIds, ct);
            return matches.DistinctBy(g => g.IgdbId).ToDictionary(g => g.IgdbId);
        }
        catch (HttpRequestException ex)
        {
            logger.LogWarning(ex, "Falha HTTP ao consultar o catálogo no onboarding.");
        }
        catch (OperationCanceledException ex) when (!ct.IsCancellationRequested)
        {
            logger.LogWarning(ex, "Timeout ao consultar o catálogo no onboarding.");
        }

        return new Dictionary<int, CatalogGameDto>();
    }

    private static async Task<(Game? Game, string? Error)> ResolveGameAsync(
        Guid? gameId,
        OnboardingGameSeed? seed,
        string notFoundMessage,
        AppDbContext db,
        IReadOnlyDictionary<int, CatalogGameDto> catalogById,
        CancellationToken ct)
    {
        if (gameId.HasValue)
        {
            var existingById = db.Games.Local.FirstOrDefault(g => g.Id == gameId.Value)
                ?? await db.Games.FirstOrDefaultAsync(g => g.Id == gameId.Value, ct);
            if (existingById is not null)
            {
                return (existingById, null);
            }

            if (seed is null)
            {
                return (null, notFoundMessage);
            }
        }

        if (seed is null)
        {
            return (null, null);
        }

        if (seed.GameId.HasValue)
        {
            var existingSeedById = db.Games.Local.FirstOrDefault(g => g.Id == seed.GameId.Value)
                ?? await db.Games.FirstOrDefaultAsync(g => g.Id == seed.GameId.Value, ct);
            if (existingSeedById is not null)
            {
                return (existingSeedById, null);
            }
        }

        if (seed.IgdbId <= 0 || string.IsNullOrWhiteSpace(seed.Title))
        {
            return (null, notFoundMessage);
        }

        var existing = db.Games.Local.FirstOrDefault(g => g.IgdbId == seed.IgdbId)
            ?? await db.Games.FirstOrDefaultAsync(g => g.IgdbId == seed.IgdbId, ct);

        if (existing is not null)
        {
            return (existing, null);
        }

        var catalogGame = catalogById.GetValueOrDefault(seed.IgdbId);
        var editionError = GameEditionRegistrationGuard.Validate(seed.Title, versionParentId: null, catalogGame);
        if (editionError is not null)
        {
            return (null, editionError);
        }

        var officialPlatforms = IgdbPlatformNormalizer.NormalizeLabels(
            catalogGame?.Platforms ?? seed.OfficialPlatforms ?? seed.Platforms);
        var title = catalogGame?.Title ?? seed.Title;
        var slug = catalogGame?.Slug ?? seed.Slug;
        var created = Game.Create(
            seed.IgdbId,
            title,
            string.IsNullOrWhiteSpace(slug) ? title : slug.Trim(),
            catalogGame?.CoverUrl ?? seed.CoverUrl,
            catalogGame?.ReleaseYear ?? seed.ReleaseYear,
            catalogGame?.Genres ?? seed.Genres,
            officialPlatforms,
            summary: catalogGame?.Summary,
            developer: catalogGame?.Developer,
            themes: catalogGame?.Themes,
            franchiseSlug: catalogGame?.FranchiseSlug ?? seed.FranchiseSlug,
            franchiseName: catalogGame?.FranchiseName ?? seed.FranchiseName,
            firstReleaseDate: catalogGame?.FirstReleaseDate ?? seed.FirstReleaseDate);
        db.Games.Add(created);
        return (created, null);
    }

    private static void AddShelfEntryIfMissing(
        Guid userId,
        Game game,
        GameStatus status,
        OnboardingGameSeed? seed,
        Request request,
        User player,
        DateTimeOffset now,
        HashSet<Guid> existingShelfGameIds,
        AppDbContext db)
    {
        if (!existingShelfGameIds.Add(game.Id))
        {
            return;
        }

        game.EnsureStatusAllowed(status, now);

        var (canonicalPlatform, canonicalPlayedPlatform) = ResolveShelfPlatform(seed, request, player, game);
        var userGame = UserGame.Create(
            userId,
            game.Id,
            now,
            status,
            canonicalPlatform,
            gameReleaseYear: game.ReleaseYear,
            playedPlatform: canonicalPlayedPlatform);
        userGame.AwardRunXp(game.MainStoryMinutes, game.ExplorerMinutes, game.CompletionistMinutes);
        db.UserGames.Add(userGame);
    }

    private static (string CanonicalPlatform, string? CanonicalPlayedPlatform) ResolveShelfPlatform(
        OnboardingGameSeed? seed,
        Request request,
        User player,
        Game game)
    {
        var rawCandidate = new[]
        {
            seed?.Platform,
            request.FavoritePlatform,
            player.FavoritePlatform,
            request.OwnedPlatforms?.FirstOrDefault(p => !string.IsNullOrWhiteSpace(p)),
            game.OfficialPlatforms.FirstOrDefault(p => !string.IsNullOrWhiteSpace(p))
        }.FirstOrDefault(p => !string.IsNullOrWhiteSpace(p));

        var canonicalPlayedPlatform = IgdbPlatformNormalizer.NormalizeOptionalUserPlatform(rawCandidate)
            ?? (string.IsNullOrWhiteSpace(rawCandidate) ? null : rawCandidate.Trim());
        var canonicalPlatform = canonicalPlayedPlatform ?? "PC";

        return (canonicalPlatform, canonicalPlayedPlatform);
    }
}
