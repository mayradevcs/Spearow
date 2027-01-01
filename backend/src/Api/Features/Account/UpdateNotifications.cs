using System.Security.Claims;
using Api.Endpoints;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Account;

public static class UpdateNotifications
{
    public sealed record Request(bool NotifyReactions);

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPut("/account/notifications", HandleAsync)
            .RequireRateLimiting("api-write");
    }

    private static async Task<Results<NoContent, NotFound>> HandleAsync(
        Request request,
        ClaimsPrincipal principal,
        AppDbContext db,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(principal);
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return TypedResults.NotFound();

        user.SetNotifyReactions(request.NotifyReactions);
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
}
