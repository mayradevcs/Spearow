using Domain.Services;
using Api.Features.Games;
using Api.Features.Shelf;
using Application.Contracts;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using CatalogGameDto = Application.Contracts.CatalogGameDto;

namespace Api.Features.Profile;

public static partial class CompleteOnboarding
{
    private static async Task<string?> AddOnboardingShelfAsync(
        Request request,
        User player,
        DateTimeOffset now,
        AppDbContext db,
        IReadOnlyDictionary<int, CatalogGameDto> catalogById,
        CancellationToken ct)
    {
        const string wantNotFound = "Jogo de Quero Jogar não encontrado no catálogo.";
        var picks = new List<(Guid? GameId, OnboardingGameSeed? Seed, GameStatus Status, string NotFound)>();
        if (request.PlayingNowGame is { } playing)
        {
            picks.Add((playing.GameId, playing, GameStatus.Playing,
                "Jogo de Jogando Agora não encontrado no catálogo."));
        }

        picks.AddRange((request.WantToPlayGames ?? [])
            .Select(seed => (seed.GameId, (OnboardingGameSeed?)seed, GameStatus.WantToPlay, wantNotFound)));
        picks.AddRange((request.WantToPlayGameIds ?? [])
            .Select(id => ((Guid?)id, (OnboardingGameSeed?)null, GameStatus.WantToPlay, wantNotFound)));
        if (picks.Count == 0)
        {
            return null;
        }

        var existingShelfGameIds = (await db.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == player.Id)
            .Select(ug => ug.GameId)
            .ToListAsync(ct))
            .ToHashSet();

        foreach (var (GameId, Seed, Status, NotFound) in picks)
        {
            var (game, error) = await ResolveGameAsync(
                GameId, Seed, NotFound, db, catalogById, ct);
            if (error is not null)
            {
                return error;
            }

            if (game is not null)
            {
                await AddShelfEntryIfMissingAsync(
                    player.Id, game, Status, Seed, request, player, now,
                    existingShelfGameIds, db, ct);
            }
        }

        return null;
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
        var dlc = await db.Dlcs.AsNoTracking().FirstOrDefaultAsync(d => d.IgdbId == seed.IgdbId, ct);
        var editionError = GameEditionRegistrationGuard.Validate(seed.Title, versionParentId: null, catalogGame, dlc);
        if (editionError is not null)
        {
            return (null, editionError);
        }

        if (catalogGame is null)
        {
            return (null, CatalogGameFactory.UnavailableMessage);
        }

        var created = CatalogGameFactory.Create(catalogGame);
        db.Games.Add(created);
        return (created, null);
    }

    private static async Task AddShelfEntryIfMissingAsync(
        Guid userId,
        Game game,
        GameStatus status,
        OnboardingGameSeed? seed,
        Request request,
        User player,
        DateTimeOffset now,
        HashSet<Guid> existingShelfGameIds,
        AppDbContext db,
        CancellationToken ct)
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
        userGame.AwardRunXp(
            game.MainStoryMinutes, game.ExplorerMinutes, game.CompletionistMinutes,
            await VersionXp.CompletedInAnotherVersionAsync(db, userGame, ct));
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

        var canonicalPlayedPlatform = PlatformNormalizer.NormalizePlayedPlatform(rawCandidate);
        var canonicalPlatform = canonicalPlayedPlatform ?? "PC";

        return (canonicalPlatform, canonicalPlayedPlatform);
    }
}
