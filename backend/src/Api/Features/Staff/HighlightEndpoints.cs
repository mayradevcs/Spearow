using System.Security.Claims;
using Api.Features.Games;
using Application.Contracts;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Infrastructure.Media;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Staff;

/// <summary>Só o Dono escolhe o jogo do momento do Início.</summary>
public static class HighlightEndpoints
{
    public static void MapEndpoints(IEndpointRouteBuilder api)
    {
        var highlight = api.MapGroup("/staff/highlight").RequireRole(UserRole.Owner);
        highlight.MapGet("/trending", TrendingAsync).RequireRateLimiting("api-read");
        highlight.MapPut("", PublishAsync).RequireRateLimiting("api-write");
    }

    private static async Task<Ok<IReadOnlyList<CatalogGameDto>>> TrendingAsync(
        IGameCatalogProvider catalogProvider, AppDbContext db, CancellationToken ct) =>
        TypedResults.Ok(await StaffEdits.ApplyAsync(
            await CurationFilter.ApplyAsync(await catalogProvider.GetTrendingAsync(ct), db, ct), db, ct));

    private static async Task<Results<NoContent, BadRequest<string>>> PublishAsync(
        PublishHighlightRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        IGameCatalogProvider catalogProvider,
        MediaStore media,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var now = timeProvider.GetUtcNow();
        var actor = (await StaffAccess.ActorAsync(db, principal, now, ct))!;
        var found = request.IgdbId > 0
            ? (await catalogProvider.GetByIdsAsync([request.IgdbId], ct)).FirstOrDefault()
            : null;
        if (found is null)
        {
            return TypedResults.BadRequest(CatalogGameFactory.UnavailableMessage);
        }

        var game = await db.Games.FirstOrDefaultAsync(g => g.IgdbId == request.IgdbId, ct);
        if (game is null)
        {
            game = CatalogGameFactory.Create(found);
            db.Games.Add(game);
        }

        // O banner do catálogo é pequeno para o topo: a IGDB serve o mesmo em 1080p.
        var art = found.BannerUrl?.Replace("t_screenshot_big", "t_1080p");
        if (!string.IsNullOrEmpty(request.ArtDataUrl))
        {
            try
            {
                var artId = Guid.CreateVersion7();
                await media.WriteBannerAsync(artId, MediaStore.EncodeBanner(request.ArtDataUrl), ct);
                art = MediaStore.BannerUrl(artId);
            }
            catch (DomainException ex)
            {
                return TypedResults.BadRequest(ex.Message);
            }
        }

        if (string.IsNullOrEmpty(art))
        {
            return TypedResults.BadRequest("Este jogo não tem banner. Envie uma arte antes de publicar.");
        }

        if (await db.HomeHighlights.FirstOrDefaultAsync(ct) is { } current)
        {
            current.Change(game.Id, art);
        }
        else
        {
            db.HomeHighlights.Add(HomeHighlight.Create(game.Id, art));
        }

        db.ModerationLog.Add(ModerationLogEntry.Create(actor.Username, $"trocou o destaque do Início para {game.Title}", now));
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
}
