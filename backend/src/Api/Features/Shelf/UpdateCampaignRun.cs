using System.Security.Claims;
using Application.Contracts;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

public static class UpdateCampaignRun
{
    public sealed record Request(
        GameStatus? Status = null,
        CompletionTier? CompletionTier = null,
        int? CompletedYear = null);

    public sealed record Response(
        Guid UserGameId,
        Guid GameId,
        string Platform,
        GameStatus Status,
        CompletionTier CompletionTier,
        int? CompletedYear,
        int ReplayCount,
        CampaignRunDto Run,
        IReadOnlyList<CampaignRunDto> Runs,
        IReadOnlyList<string> RegisteredPlatforms);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPatch("/shelf/{userGameId:guid}/runs/{runId:guid}", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<Ok<Response>, BadRequest<string>, NotFound>> HandleAsync(
        Guid userGameId,
        Guid runId,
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
            .Include(ug => ug.Runs)
            .FirstOrDefaultAsync(ug => ug.UserId == userId && (ug.Id == userGameId || ug.GameId == userGameId), ct);

        if (userGame is null)
        {
            return TypedResults.NotFound();
        }

        try
        {
            var updatedRun = userGame.UpdateRun(
                runId,
                request.Status,
                request.CompletionTier,
                request.CompletedYear,
                timeProvider.GetUtcNow());

            if (updatedRun is null)
            {
                return TypedResults.NotFound();
            }

            await db.SaveChangesAsync(ct);

            var orderedRuns = userGame.Runs
                .OrderBy(r => r.CreatedAtUtc)
                .ThenBy(r => r.Id)
                .Select(r => new CampaignRunDto(
                    r.Id,
                    r.Platform,
                    r.Status,
                    r.CompletionTier,
                    r.CompletedYear,
                    r.IsReplay,
                    r.CreatedAtUtc,
                    r.CompletedAtUtc))
                .ToList();

            var runDto = orderedRuns.First(r => r.Id == updatedRun.Id);
            var registeredPlatforms = orderedRuns
                .Select(r => r.Platform)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            return TypedResults.Ok(new Response(
                userGame.Id,
                userGame.GameId,
                userGame.Platform,
                userGame.Status,
                userGame.CompletionTier,
                userGame.CompletionYear,
                userGame.ReplayCount,
                runDto,
                orderedRuns,
                registeredPlatforms));
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }
    }
}
