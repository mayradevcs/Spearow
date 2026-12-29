using System.Security.Claims;
using System.Text.Json;
using Api.Endpoints;
using Application.Abstractions;
using Application.Contracts;
using Domain.Enums;
using Infrastructure.Data;
using Infrastructure.ExternalApis.SteamGridDb;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Profile;

public static class ProfileLayout
{
    private const int MaxPinnedPlatinums = 6;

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
        TimeProvider timeProvider,
        CancellationToken ct)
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
        if (artUrl is not null && artUrl != FullBanner(highlight!.BannerUrl)
            && !artUrl.StartsWith(SteamGridDbArtProvider.ImageHost, StringComparison.Ordinal))
        {
            return TypedResults.BadRequest("Arte de destaque inválida.");
        }

        var layout = new ProfileLayoutDto(
            request.HiddenBlocks.Distinct().ToList(),
            request.HiddenItems.Distinct().ToList(),
            request.PinnedPlatinums.Distinct().ToList(),
            highlight is null ? null : request.HighlightGameId,
            artUrl,
            Math.Clamp(request.HighlightArtPosition, 0, 100));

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
        var game = await CompletedGameAsync(db, EndpointHelpers.GetUserId(principal), gameId, ct);
        if (game is null) return TypedResults.NotFound();

        var heroes = await artProvider.GetHeroesAsync(game.Title, game.ReleaseYear, ct);
        if (heroes.Count == 0 && FullBanner(game.BannerUrl) is { } banner)
        {
            heroes = [new GameArtDto(banner, banner)];
        }

        return TypedResults.Ok(heroes);
    }

    private sealed record CompletedGame(string Title, int ReleaseYear, string? BannerUrl);

    private static Task<CompletedGame?> CompletedGameAsync(AppDbContext db, Guid userId, Guid gameId, CancellationToken ct) =>
        db.UserGames.AsNoTracking()
            .Where(ug => ug.UserId == userId && ug.GameId == gameId && ug.Runs.Any(r => r.Status == GameStatus.Completed))
            .Join(db.Games, ug => ug.GameId, g => g.Id, (_, g) => new CompletedGame(g.Title, g.ReleaseYear, g.BannerUrl))
            .FirstOrDefaultAsync(ct);

    private static string? FullBanner(string? url) => url?.Replace("t_screenshot_big", "t_1080p");
}
