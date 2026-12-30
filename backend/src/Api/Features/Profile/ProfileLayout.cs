using System.Security.Claims;
using System.Text.Json;
using Api.Endpoints;
using Application.Abstractions;
using Application.Contracts;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Infrastructure.ExternalApis.SteamGridDb;
using Infrastructure.Media;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Profile;

public static class ProfileLayout
{
    private const int MaxPinnedPlatinums = 6;
    private static readonly SemaphoreSlim Conversion = new(1, 1);

    private static readonly HashSet<string> Blocks =
        ["favoritos", "destaques", "diario", "arquetipos", "quero", "telemetria"];

    private static readonly HashSet<string> Items =
        ["platinas", "suas", "longo", "ano", "antigo", "franquia", "dificil", "rezerado", "plataformas", "seguidos"];

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static void MapEndpoints(IEndpointRouteBuilder group)
    {
        group.MapGet("/profile/layout", GetAsync).RequireRateLimiting("api-read");
        group.MapPut("/profile/layout", SaveAsync).RequireRateLimiting("api-write");
        group.MapGet("/profile/layout/art/{gameId:guid}", GetArtAsync).RequireRateLimiting("api-read");
    }

    public static ProfileLayoutDto Read(string? json) =>
        string.IsNullOrWhiteSpace(json)
            ? ProfileLayoutDto.Default
            : JsonSerializer.Deserialize<ProfileLayoutDto>(json, Json) ?? ProfileLayoutDto.Default;

    private static async Task<Ok<ProfileLayoutDto>> GetAsync(ClaimsPrincipal principal, AppDbContext db, CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(principal);
        var json = await db.Users.AsNoTracking().Where(u => u.Id == userId).Select(u => u.ProfileLayout).FirstOrDefaultAsync(ct);
        return TypedResults.Ok(Read(json));
    }

    private static async Task<Results<Ok<ProfileLayoutDto>, BadRequest<string>, NotFound>> SaveAsync(
        ProfileLayoutDto request,
        ClaimsPrincipal principal,
        AppDbContext db,
        MediaStore media,
        IHttpClientFactory httpClientFactory,
        ILoggerFactory loggerFactory,
        TimeProvider timeProvider,
        CancellationToken ct,
        bool publish = false)
    {
        var userId = EndpointHelpers.GetUserId(principal);
        var player = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (player is null) return TypedResults.NotFound();

        if (request.HiddenBlocks is null || request.HiddenItems is null || request.PinnedPlatinums is null
            || request.HiddenBlocks.Any(b => !Blocks.Contains(b)) || request.HiddenItems.Any(i => !Items.Contains(i))
            || request.PinnedPlatinums.Count > MaxPinnedPlatinums)
        {
            return TypedResults.BadRequest("Escolha de perfil inválida.");
        }

        var highlight = request.HighlightGameId is { } gameId
            ? await CompletedGameAsync(db, userId, gameId, ct)
            : null;
        var artUrl = highlight is null ? null : request.HighlightArtUrl;
        var header = request.HeaderGameId is { } headerId && headerId == player.FavoriteGameId
            ? await db.Games.AsNoTracking().Where(g => g.Id == headerId).Select(g => new { g.BannerUrl }).FirstOrDefaultAsync(ct)
            : null;
        var headerUrl = header is null ? null : request.HeaderArtUrl;

        var stored = Read(player.ProfileLayout);
        if (artUrl is not null && artUrl == stored.HighlightArtUrl && !IsAllowedArt(artUrl, highlight!.BannerUrl, media))
        {
            artUrl = null;
        }

        if (headerUrl is not null && headerUrl == stored.HeaderArtUrl && !IsAllowedArt(headerUrl, header!.BannerUrl, media))
        {
            headerUrl = null;
        }

        if (artUrl is not null && !IsAllowedArt(artUrl, highlight!.BannerUrl, media)
            || headerUrl is not null && !IsAllowedArt(headerUrl, header!.BannerUrl, media))
        {
            return TypedResults.BadRequest("Arte inválida.");
        }

        if (publish)
        {
            using var client = httpClientFactory.CreateClient(MediaStore.DownloadClient);
            var logger = loggerFactory.CreateLogger(nameof(ProfileLayout));
            artUrl = await PublishArtAsync(artUrl, client, media, timeProvider, logger, ct);
            headerUrl = await PublishArtAsync(headerUrl, client, media, timeProvider, logger, ct);
        }

        var layout = new ProfileLayoutDto(
            request.HiddenBlocks.Distinct().ToList(),
            request.HiddenItems.Distinct().ToList(),
            request.PinnedPlatinums.Distinct().ToList(),
            highlight is null ? null : request.HighlightGameId,
            artUrl,
            Math.Clamp(request.HighlightArtPosition, 0, 100))
        {
            HeaderGameId = header is null ? null : request.HeaderGameId,
            HeaderArtUrl = headerUrl,
            HeaderArtPosition = Math.Clamp(request.HeaderArtPosition, 0, 100),
        };

        player.SetProfileLayout(JsonSerializer.Serialize(layout, Json), timeProvider.GetUtcNow());
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(layout);
    }

    private static async Task<Results<Ok<IReadOnlyList<GameArtDto>>, NotFound>> GetArtAsync(
        Guid gameId,
        ClaimsPrincipal principal,
        AppDbContext db,
        IGameArtProvider artProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(principal);
        var game = await CompletedGameAsync(db, userId, gameId, ct)
            ?? await db.Games.AsNoTracking()
                .Where(g => g.Id == gameId && db.Users.Any(u => u.Id == userId && u.FavoriteGameId == gameId))
                .Select(g => new CompletedGame(g.Title, g.ReleaseYear, g.BannerUrl))
                .FirstOrDefaultAsync(ct);
        if (game is null) return TypedResults.NotFound();

        var heroes = await artProvider.GetHeroesAsync(game.Title, game.ReleaseYear, ct);
        if (heroes.Count == 0 && FullBanner(game.BannerUrl) is { } banner)
        {
            heroes = [new GameArtDto(banner, banner)];
        }

        return TypedResults.Ok(heroes);
    }

    private static bool IsAllowedArt(string url, string? bannerUrl, MediaStore media) =>
        url == FullBanner(bannerUrl)
        || url.StartsWith(SteamGridDbArtProvider.ImageHost, StringComparison.Ordinal)
        || url == MediaStore.ArtPathPrefix + Path.GetFileName(url) && File.Exists(media.ArtFile(url));

    private static async Task<string?> PublishArtAsync(
        string? url, HttpClient client, MediaStore media, TimeProvider timeProvider, ILogger logger, CancellationToken ct)
    {
        if (url is null || !Uri.TryCreate(url, UriKind.Absolute, out var source)
            || source.Scheme != Uri.UriSchemeHttps
            || !(source.Host == "images.igdb.com"
                || source.Host == "cdn2.steamgriddb.com" && source.AbsolutePath.StartsWith("/hero/", StringComparison.Ordinal)))
        {
            return url;
        }

        var local = $"{MediaStore.ArtPathPrefix}{Path.GetFileNameWithoutExtension(source.AbsolutePath)}.webp";
        var file = media.ArtFile(local);
        try
        {
            if (File.Exists(file))
            {
                File.SetLastWriteTimeUtc(file, timeProvider.GetUtcNow().UtcDateTime);
                return local;
            }

            var original = await client.GetByteArrayAsync(source, ct);
            await Conversion.WaitAsync(ct);
            try
            {
                await media.WriteAsync(file, MediaStore.EncodeArt(original), ct);
            }
            finally
            {
                Conversion.Release();
            }

            return local;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or DomainException or IOException && !ct.IsCancellationRequested)
        {
            logger.LogWarning(ex, "Não foi possível converter a arte {Source}.", source);
            return url;
        }
    }

    private sealed record CompletedGame(string Title, int ReleaseYear, string? BannerUrl);

    private static Task<CompletedGame?> CompletedGameAsync(AppDbContext db, Guid userId, Guid gameId, CancellationToken ct) =>
        db.UserGames.AsNoTracking()
            .Where(ug => ug.UserId == userId && ug.GameId == gameId && ug.Runs.Any(r => r.Status == GameStatus.Completed))
            .Join(db.Games, ug => ug.GameId, g => g.Id, (_, g) => new CompletedGame(g.Title, g.ReleaseYear, g.BannerUrl))
            .FirstOrDefaultAsync(ct);

    private static string? FullBanner(string? url) => url?.Replace("t_screenshot_big", "t_1080p");
}
