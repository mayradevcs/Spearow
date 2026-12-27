using System.Security.Claims;
using Api.Endpoints;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Friends;

public static class RemoveFriend
{
    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapDelete("/friends/{friendId:guid}", HandleAsync)
            .RequireRateLimiting("api-write");
    }

    private static async Task<NoContent> HandleAsync(
        Guid friendId,
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);
        var friendship = await db.Friendships
            .FirstOrDefaultAsync(f =>
                f.Status == FriendshipStatus.Accepted &&
                ((f.RequesterId == userId && f.AddresseeId == friendId) ||
                 (f.RequesterId == friendId && f.AddresseeId == userId)),
                ct);

        if (friendship is not null)
        {
            var relatedNotifications = await db.Notifications
                .Where(n => n.ReferenceId == friendship.Id)
                .ToListAsync(ct);

            db.Notifications.RemoveRange(relatedNotifications);
            db.Friendships.Remove(friendship);
            await db.SaveChangesAsync(ct);
        }

        return TypedResults.NoContent();
    }
}
