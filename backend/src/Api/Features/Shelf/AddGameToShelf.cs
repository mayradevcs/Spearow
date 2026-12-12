using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

public static class AddGameToShelf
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
        string? Platform = null);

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
        string? Developer = null);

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
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var rawUserId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(rawUserId, out var userId))
        {
            throw new UnauthorizedAccessException();
        }

        try
        {
            var game = await db.Games.FirstOrDefaultAsync(g => g.IgdbId == request.IgdbId, ct);
            if (game is null)
            {
                game = Game.Create(
                    request.IgdbId,
                    request.Title,
                    request.Slug,
                    request.CoverUrl,
                    request.ReleaseYear,
                    request.Genres,
                    request.OfficialPlatforms,
                    request.TimeToBeatHastilyMinutes,
                    request.TimeToBeatNormallyMinutes,
                    request.TimeToBeatCompletelyMinutes,
                    request.Summary,
                    request.Developer);
                db.Games.Add(game);
            }
            else
            {
                game.UpdateMetadata(
                    request.CoverUrl,
                    request.ReleaseYear,
                    request.Genres,
                    request.OfficialPlatforms,
                    request.TimeToBeatHastilyMinutes,
                    request.TimeToBeatNormallyMinutes,
                    request.TimeToBeatCompletelyMinutes,
                    request.Summary,
                    request.Developer);
            }

            var exists = await db.UserGames
                .AnyAsync(ug => ug.UserId == userId && ug.GameId == game.Id, ct);
            if (exists)
            {
                return TypedResults.Conflict("Este jogo já está na sua estante.");
            }

            var now = timeProvider.GetUtcNow();
            var userGame = UserGame.CreateInWantToPlay(userId, game.Id, now, request.Platform);
            db.UserGames.Add(userGame);
            await db.SaveChangesAsync(ct);

            var response = new Response(
                userGame.Id,
                game.Id,
                (int)game.IgdbId,
                game.Title,
                game.Slug,
                string.IsNullOrWhiteSpace(game.CoverUrl) ? null : game.CoverUrl,
                game.ReleaseYear == 0 ? null : game.ReleaseYear,
                userGame.Status,
                userGame.LastCheckpointNote,
                userGame.UpdatedAt,
                userGame.Platform,
                game.Genres,
                game.OfficialPlatforms,
                game.TimeToBeatHastilyMinutes,
                game.TimeToBeatNormallyMinutes,
                game.TimeToBeatCompletelyMinutes,
                game.Summary,
                game.Developer);

            return TypedResults.Created($"/api/shelf/{game.Id}", response);
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }
    }
}
