using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Api.Features.Shelf;

public static class CompleteShelfGame
{
    public sealed record Request(
        int? CompletionYear = null,
        string? Platform = null,
        [MaxLength(UserGame.MaxPlayedPlatformLength)] string? PlayedPlatform = null,
        [MaxLength(UserGame.MaxCheckpointLength)] string? CheckpointNote = null,
        CompletionTier? CompletionTier = null);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPost("/shelf/{id:guid}/complete", HandleAsync)
            .RequireAuthorization()
            .RequireRateLimiting("api-write");
    }

    public static Task<Results<Ok<UpdateShelfStatus.Response>, BadRequest<string>, NotFound>> HandleAsync(
        Guid id,
        Request? request,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var payload = request ?? new Request();

        var statusRequest = new UpdateShelfStatus.Request(
            Status: GameStatus.Completed,
            CompletionYear: payload.CompletionYear,
            Platform: payload.Platform,
            CheckpointNote: payload.CheckpointNote,
            PlayedPlatform: payload.PlayedPlatform ?? payload.Platform,
            CompletionTier: payload.CompletionTier);

        return UpdateShelfStatus.HandleAsync(id, statusRequest, user, db, timeProvider, ct);
    }
}
