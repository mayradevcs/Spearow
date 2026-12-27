using System.Security.Claims;
using Api.Endpoints;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Staff;

/// <summary>A pessoa advertida confirma que leu; o aviso não volta.</summary>
public static class MyWarnings
{
    public static void MapEndpoint(IEndpointRouteBuilder api) =>
        api.MapPost("/me/warnings/{id:guid}/seen", HandleAsync).RequireRateLimiting("api-write");

    private static async Task<Results<NoContent, NotFound>> HandleAsync(
        Guid id, ClaimsPrincipal principal, AppDbContext db, TimeProvider timeProvider, CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(principal);
        var warning = await db.Sanctions.FirstOrDefaultAsync(
            s => s.Id == id && s.UserId == userId && s.Kind == SanctionKind.Warning, ct);
        if (warning is null) return TypedResults.NotFound();

        warning.MarkSeen(timeProvider.GetUtcNow());
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
}
