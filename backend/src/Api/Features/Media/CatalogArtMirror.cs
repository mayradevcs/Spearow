using System.Net;
using System.Text.RegularExpressions;
using Api.Features.Games;
using Api.Features.Profile;
using Application.Contracts;
using Infrastructure.Data;
using Infrastructure.Media;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Media;

public sealed partial class CatalogArtMirror(
    IServiceScopeFactory scopeFactory,
    IHttpClientFactory httpClientFactory,
    MediaStore media,
    ILogger<CatalogArtMirror> logger) : BackgroundService
{
    private const int MaxImageBytes = 15 * 1024 * 1024;
    private static readonly TimeSpan Interval = TimeSpan.FromMinutes(10);
    private static readonly TimeSpan Pause = TimeSpan.FromMilliseconds(250);

    [GeneratedRegex(@"^https://images\.igdb\.com/igdb/image/upload/t_(cover_big|screenshot_big)/(\w+)\.jpg$")]
    private static partial Regex IgdbImage();

    [GeneratedRegex(@"^https://cdn2\.steamgriddb\.com/hero/([\w-]+\.(?:png|jpg|jpeg|webp))$")]
    private static partial Regex HeroImage();

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval);
        do
        {
            try
            {
                await FillMissingBannersAsync(stoppingToken);
                await SyncAsync(stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogWarning(ex, "Falha ao copiar as artes do catálogo.");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    public async Task FillMissingBannersAsync(CancellationToken ct)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var games = await db.Games.Where(g => g.BannerUrl == null && g.IgdbId > 0).ToListAsync(ct);
        if (games.Count == 0) return;

        var catalog = scope.ServiceProvider.GetRequiredService<IGameCatalogProvider>();
        var found = await catalog.GetByIdsAsync(games.Select(g => g.IgdbId.ToIgdbInt()), ct);
        var banners = found
            .DistinctBy(g => g.IgdbId)
            .ToDictionary(g => g.IgdbId, g => g.BannerUrl);

        foreach (var game in games)
        {
            if (banners.GetValueOrDefault(game.IgdbId.ToIgdbInt()) is { } banner)
            {
                game.UpdateMetadata(null, null, null, null, null, null, null, null, null, bannerUrl: banner);
            }
        }

        await db.SaveChangesAsync(ct);
    }

    public async Task SyncAsync(CancellationToken ct)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var games = await db.Games.AsNoTracking().Select(g => new { g.CoverUrl, g.BannerUrl }).ToListAsync(ct);

        var layouts = await db.Users.AsNoTracking()
            .Where(u => u.ProfileLayout != null)
            .Select(u => u.ProfileLayout)
            .ToListAsync(ct);
        var wanted = games
            .SelectMany(g => new[] { g.CoverUrl, g.BannerUrl })
            .Concat(layouts.Select(json => ProfileLayout.Read(json).HighlightArtUrl))
            .SelectMany(Copies)
            .DistinctBy(c => c.File)
            .ToList();

        using var client = httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(20);
        client.MaxResponseContentBufferSize = MaxImageBytes;

        var complete = true;
        foreach (var copy in wanted.Where(c => !File.Exists(c.File)))
        {
            try
            {
                await media.WriteAsync(copy.File, await client.GetByteArrayAsync(copy.Source, ct), ct);
            }
            catch (HttpRequestException ex) when (ex.StatusCode == HttpStatusCode.NotFound)
            {
                logger.LogDebug("Arte indisponível na IGDB: {Source}", copy.Source);
            }
            catch (Exception ex) when (!ct.IsCancellationRequested)
            {
                complete = false;
                logger.LogWarning(ex, "Não foi possível copiar {Source}.", copy.Source);
            }

            await Task.Delay(Pause, ct);
        }

        if (!complete) return;

        var keep = wanted.Select(c => c.File).ToHashSet();
        foreach (var name in new[] { "igdb", "steamgrid" })
        {
            var folder = Path.Combine(media.RootPath, name);
            if (!Directory.Exists(folder)) continue;

            foreach (var file in Directory.EnumerateFiles(folder, "*", SearchOption.AllDirectories))
            {
                if (!keep.Contains(file)) File.Delete(file);
            }
        }
    }

    private IEnumerable<(string Source, string File)> Copies(string? url)
    {
        var hero = HeroImage().Match(url ?? string.Empty);
        if (hero.Success)
        {
            yield return (hero.Value, Path.Combine(media.RootPath, "steamgrid", hero.Groups[1].Value));
            yield break;
        }

        var match = IgdbImage().Match(url ?? string.Empty);
        if (!match.Success) yield break;

        var (size, imageId) = (match.Groups[1].Value, match.Groups[2].Value);
        string[] sizes = size == "cover_big" ? ["cover_big", "cover_big_2x"] : ["1080p"];
        foreach (var target in sizes)
        {
            yield return (
                $"https://images.igdb.com/igdb/image/upload/t_{target}/{imageId}.jpg",
                Path.Combine(media.RootPath, "igdb", target, $"{imageId}.jpg"));
        }
    }
}
