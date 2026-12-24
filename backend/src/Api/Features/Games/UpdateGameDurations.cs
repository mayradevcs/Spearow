using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Games;

public static class UpdateGameDurations
{
    public sealed record Request(
        int? MainStoryMinutes,
        int? ExplorerMinutes,
        int? CompletionistMinutes);

    public sealed record Response(
        Guid GameId,
        int? MainStoryMinutes,
        int? ExplorerMinutes,
        int? CompletionistMinutes,
        string? DurationSource,
        DateTimeOffset? DurationSyncedAtUtc);

    // Altera o catálogo global e não há papel de administrador: só é mapeado fora de produção.
    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPatch("/games/{gameId:guid}/durations", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<Ok<Response>, BadRequest<string>, NotFound>> HandleAsync(
        Guid gameId,
        Request request,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var game = await db.Games.FirstOrDefaultAsync(g => g.Id == gameId, ct);
        if (game is null)
        {
            return TypedResults.NotFound();
        }

        try
        {
            game.SetManualDurations(
                request.MainStoryMinutes,
                request.ExplorerMinutes,
                request.CompletionistMinutes,
                timeProvider.GetUtcNow());
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }

        await db.SaveChangesAsync(ct);

        return TypedResults.Ok(new Response(
            game.Id,
            game.MainStoryMinutes,
            game.ExplorerMinutes,
            game.CompletionistMinutes,
            game.DurationSource,
            game.DurationSyncedAtUtc));
    }
}