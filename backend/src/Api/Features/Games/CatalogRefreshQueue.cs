using System.Collections.Concurrent;
using System.Threading.Channels;
using Application.Abstractions;
using Application.Contracts;
using Domain.Entities;
using Domain.Services;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace Api.Features.Games;

public interface ICatalogRefresh
{
    void Enqueue(Guid gameId);
}

public sealed class CatalogRefreshQueue(
    IServiceScopeFactory scopeFactory,
    IMemoryCache cache,
    TimeProvider timeProvider,
    ILogger<CatalogRefreshQueue> logger) : BackgroundService, ICatalogRefresh
{
    private static readonly TimeSpan PlatformSyncCooldown = TimeSpan.FromHours(12);
    private static readonly TimeSpan PlatformSyncErrorCooldown = TimeSpan.FromMinutes(10);

    private readonly Channel<Guid> _channel = Channel.CreateUnbounded<Guid>();
    private readonly ConcurrentDictionary<Guid, byte> _pending = new();

    public void Enqueue(Guid gameId)
    {
        if (_pending.TryAdd(gameId, 0))
        {
            _channel.Writer.TryWrite(gameId);
        }
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var gameId in _channel.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                await RefreshAsync(gameId, stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogWarning(ex, "Falha ao atualizar o jogo {GameId} em segundo plano.", gameId);
            }
            finally
            {
                _pending.TryRemove(gameId, out _);
            }
        }
    }

    public async Task RefreshAsync(Guid gameId, CancellationToken ct)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var game = await db.Games.FirstOrDefaultAsync(g => g.Id == gameId, ct);
        if (game is null)
        {
            return;
        }

        var platformsChanged = await TrySyncPlatformsAsync(
            game, scope.ServiceProvider.GetRequiredService<IGameCatalogProvider>(), ct);
        var durationsChanged = await GameDurationSync.ApplyIfNeededAsync(
            game,
            scope.ServiceProvider.GetRequiredService<IGameDurationProvider>(),
            timeProvider.GetUtcNow(),
            ct);

        if (platformsChanged || durationsChanged)
        {
            await db.SaveChangesAsync(ct);
        }
    }

    private async Task<bool> TrySyncPlatformsAsync(
        Game game,
        IGameCatalogProvider catalogProvider,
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
                var mergedPlatforms = PlatformNormalizer.MergeCanonical(game.OfficialPlatforms, dto.Platforms);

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

            if (!game.BannerLocked && !string.IsNullOrWhiteSpace(dto?.BannerUrl) && dto.BannerUrl != game.BannerUrl)
            {
                game.UpdateMetadata(
                    coverUrl: null,
                    releaseYear: null,
                    genres: null,
                    officialPlatforms: null,
                    timeToBeatHastilyMinutes: null,
                    timeToBeatNormallyMinutes: null,
                    timeToBeatCompletelyMinutes: null,
                    summary: null,
                    developer: null,
                    bannerUrl: dto.BannerUrl);
                updated = true;
            }

            if (dto?.GameModes is { Count: > 0 } modes && game.GameModes.Count == 0)
            {
                game.UpdateMetadata(
                    coverUrl: null,
                    releaseYear: null,
                    genres: null,
                    officialPlatforms: null,
                    timeToBeatHastilyMinutes: null,
                    timeToBeatNormallyMinutes: null,
                    timeToBeatCompletelyMinutes: null,
                    summary: null,
                    developer: null,
                    gameModes: modes);
                updated = true;
            }

            if (dto?.OriginalIgdbId is { } original && game.OriginalIgdbId != original)
            {
                game.LinkOriginal(original);
                updated = true;
            }

            SetCooldown(cooldownKey, PlatformSyncCooldown);
            return updated;
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            logger.LogWarning(
                ex,
                "Falha ao sincronizar plataformas na IGDB para o jogo {GameId} (IgdbId {IgdbId}).",
                game.Id,
                game.IgdbId);
            SetCooldown(cooldownKey, PlatformSyncErrorCooldown);
            return false;
        }
    }

    private void SetCooldown(string key, TimeSpan duration) =>
        cache.Set(key, true, new MemoryCacheEntryOptions { AbsoluteExpirationRelativeToNow = duration, Size = 1 });
}
