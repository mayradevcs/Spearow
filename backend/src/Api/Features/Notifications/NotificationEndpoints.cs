using System.Security.Claims;
using Api.Endpoints;
using Application.DTOs;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Notifications;

public static class NotificationEndpoints
{
    private const int MaxNotifications = 30;

    public static void MapEndpoints(IEndpointRouteBuilder api)
    {
        api.MapGet("/notifications", GetNotificationsAsync)
            .RequireRateLimiting("api-read");

        api.MapPatch("/notifications/{id:guid}/read", MarkAsReadAsync)
            .RequireRateLimiting("api-write");

        api.MapPatch("/notifications/read-all", MarkAllAsReadAsync)
            .RequireRateLimiting("api-write");
    }

    private static async Task<Ok<NotificationsResponseDto>> GetNotificationsAsync(
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);

        var unreadCount = await db.Notifications
            .AsNoTracking()
            .CountAsync(n => n.RecipientUserId == userId && !n.IsRead, ct);

        var rawItems = await db.Notifications
            .AsNoTracking()
            .Where(n => n.RecipientUserId == userId)
            .Join(
                db.Users.AsNoTracking(),
                n => n.ActorUserId,
                actor => actor.Id,
                (n, actor) => new
                {
                    n.Id,
                    n.Type,
                    n.Message,
                    n.ReferenceId,
                    n.ActorUserId,
                    ActorDisplayName = actor.DisplayName,
                    ActorUsername = actor.Username,
                    ActorAvatarUrl = actor.AvatarUrl,
                    n.IsRead,
                    n.CreatedAtUtc
                })
            .OrderByDescending(n => n.CreatedAtUtc)
            .ThenByDescending(n => n.Id)
            .Take(MaxNotifications)
            .ToListAsync(ct);

        var receivedRequestIds = rawItems
            .Where(n => n.Type == NotificationType.FriendRequestReceived)
            .Select(n => n.ReferenceId)
            .Distinct()
            .ToList();

        var pendingRequestIds = receivedRequestIds.Count == 0
            ? []
            : (await db.Friendships
                .AsNoTracking()
                .Where(f =>
                    receivedRequestIds.Contains(f.Id) &&
                    f.AddresseeId == userId &&
                    f.Status == FriendshipStatus.Pending)
                .Select(f => f.Id)
                .ToListAsync(ct))
                .ToHashSet();

        var items = rawItems
            .Select(n =>
            {
                // Quem recebe o aviso não vê qual pessoa da equipe o advertiu ou decidiu a sugestão.
                var anonymous = n.Type is NotificationType.Warning
                    or NotificationType.SuggestionApproved or NotificationType.SuggestionRejected;
                return new NotificationItemDto(
                    n.Id,
                    n.Type.ToString(),
                    n.ReferenceId,
                    anonymous ? Guid.Empty : n.ActorUserId,
                    anonymous ? "Equipe Spearow" : n.ActorDisplayName,
                    anonymous ? string.Empty : n.ActorUsername,
                    anonymous ? null : n.ActorAvatarUrl,
                    n.IsRead,
                    n.CreatedAtUtc.ToUniversalTime(),
                    n.Type == NotificationType.FriendRequestReceived && pendingRequestIds.Contains(n.ReferenceId),
                    n.Message);
            })
            .ToList();

        return TypedResults.Ok(new NotificationsResponseDto(unreadCount, items));
    }

    private static async Task<Results<NoContent, NotFound>> MarkAsReadAsync(
        Guid id,
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);
        var notification = await db.Notifications
            .FirstOrDefaultAsync(n => n.Id == id && n.RecipientUserId == userId, ct);

        if (notification is null)
        {
            return TypedResults.NotFound();
        }

        if (!notification.IsRead)
        {
            notification.MarkAsRead();
            await db.SaveChangesAsync(ct);
        }

        return TypedResults.NoContent();
    }

    private static async Task<NoContent> MarkAllAsReadAsync(
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);
        await db.Notifications
            .Where(n => n.RecipientUserId == userId && !n.IsRead)
            .ExecuteUpdateAsync(s => s.SetProperty(n => n.IsRead, true), ct);

        return TypedResults.NoContent();
    }
}
