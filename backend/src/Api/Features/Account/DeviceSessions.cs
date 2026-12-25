using System.Security.Claims;
using Api.Endpoints;
using Application.DTOs;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Account;

/// <summary>Dispositivos conectados: cada família de refresh token é um login.</summary>
public static class DeviceSessions
{
    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapGet("/account/sessions", ListAsync)
            .RequireRateLimiting("api-read");
        group.MapDelete("/account/sessions/{sessionId:guid}", RevokeAsync)
            .RequireRateLimiting("api-write");
        group.MapDelete("/account/sessions", RevokeOthersAsync)
            .RequireRateLimiting("api-write");
    }

    public static async Task<Ok<List<DeviceSessionDto>>> ListAsync(
        ClaimsPrincipal principal,
        HttpRequest httpRequest,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(principal);
        var now = timeProvider.GetUtcNow();
        var current = await AccountSecurity.FindCurrentSessionAsync(db, userId, httpRequest, ct);

        var active = await db.RefreshTokens
            .AsNoTracking()
            .Where(t => t.UserId == userId && t.RevokedAt == null && !t.IsRotated)
            .Select(t => new { t.FamilyId, t.UserAgent, t.IssuedAtUtc, t.ExpiresAt })
            .ToListAsync(ct);

        return TypedResults.Ok(active
            .Where(t => t.ExpiresAt > now)
            .OrderByDescending(t => t.FamilyId == current)
            .ThenByDescending(t => t.IssuedAtUtc)
            .DistinctBy(t => t.FamilyId)
            .Select(t => new DeviceSessionDto(t.FamilyId, t.UserAgent, t.IssuedAtUtc, t.FamilyId == current))
            .ToList());
    }

    public static async Task<Results<NoContent, NotFound>> RevokeAsync(
        Guid sessionId,
        ClaimsPrincipal principal,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(principal);
        var tokens = await db.RefreshTokens
            .Where(t => t.UserId == userId && t.FamilyId == sessionId && t.RevokedAt == null)
            .ToListAsync(ct);
        if (tokens.Count == 0)
        {
            return TypedResults.NotFound();
        }

        foreach (var token in tokens)
        {
            token.Revoke(timeProvider.GetUtcNow());
        }

        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    public static async Task<Results<NoContent, BadRequest<string>>> RevokeOthersAsync(
        ClaimsPrincipal principal,
        HttpRequest httpRequest,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(principal);
        var current = await AccountSecurity.FindCurrentSessionAsync(db, userId, httpRequest, ct);
        if (current is null)
        {
            return TypedResults.BadRequest("Não foi possível identificar este dispositivo.");
        }

        await AccountSecurity.RevokeSessionsAsync(db, userId, current, timeProvider.GetUtcNow(), ct);
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
}
