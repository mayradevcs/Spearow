using System.Security.Claims;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

public static class UpdateShelfStatus
{
    public sealed record Request(GameStatus Status);

    public sealed record Response(
        Guid GameId,
        GameStatus Status,
        string? LastCheckpointNote,
        DateTimeOffset UpdatedAt);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPatch("/shelf/{gameId:guid}/status", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<Ok<Response>, BadRequest<string>, NotFound>> HandleAsync(
        Guid gameId,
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

        var userGame = await db.UserGames
            .FirstOrDefaultAsync(ug => ug.UserId == userId && ug.GameId == gameId, ct);

        if (userGame is null)
        {
            return TypedResults.NotFound();
        }

        try
        {
            userGame.ChangeStatus(request.Status, timeProvider.GetUtcNow());
            await db.SaveChangesAsync(ct);

            return TypedResults.Ok(new Response(
                userGame.GameId,
                userGame.Status,
                userGame.LastCheckpointNote,
                userGame.UpdatedAt));
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }
    }
}
