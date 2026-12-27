using System.Security.Claims;
using Api.Endpoints;
using Application.DTOs;
using Api.Features.Staff;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Friends;

public static class FriendRequestEndpoints
{
    public static void MapEndpoints(IEndpointRouteBuilder api)
    {
        api.MapGet("/friends/requests", GetRequestsAsync)
            .RequireRateLimiting("api-read");

        api.MapPost("/friends/requests/{targetUserId:guid}", CreateRequestAsync)
            .RequireRateLimiting("api-write");

        api.MapPost("/friends/requests/{requestId:guid}/accept", AcceptRequestAsync)
            .RequireRateLimiting("api-write");

        api.MapDelete("/friends/requests/{requestId:guid}", DeleteRequestAsync)
            .RequireRateLimiting("api-write");
    }

    private static async Task<Ok<FriendRequestsResponseDto>> GetRequestsAsync(
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);

        var rawIncoming = await db.Friendships
            .AsNoTracking()
            .Where(f => f.AddresseeId == userId && f.Status == FriendshipStatus.Pending)
            .Join(
                db.Users.AsNoTracking(),
                f => f.RequesterId,
                u => u.Id,
                (f, u) => new
                {
                    f.Id,
                    UserId = u.Id,
                    u.DisplayName,
                    u.Username,
                    u.AvatarUrl,
                    f.CreatedAtUtc
                })
            .OrderByDescending(x => x.CreatedAtUtc)
            .ToListAsync(ct);

        var rawOutgoing = await db.Friendships
            .AsNoTracking()
            .Where(f => f.RequesterId == userId && f.Status == FriendshipStatus.Pending)
            .Join(
                db.Users.AsNoTracking(),
                f => f.AddresseeId,
                u => u.Id,
                (f, u) => new
                {
                    f.Id,
                    UserId = u.Id,
                    u.DisplayName,
                    u.Username,
                    u.AvatarUrl,
                    f.CreatedAtUtc
                })
            .OrderByDescending(x => x.CreatedAtUtc)
            .ToListAsync(ct);

        var incoming = rawIncoming
            .Select(x => new FriendRequestItemDto(
                x.Id,
                x.UserId,
                x.DisplayName,
                x.Username,
                x.AvatarUrl,
                nameof(FriendshipStatus.Pending),
                x.CreatedAtUtc.ToUniversalTime()))
            .ToList();

        var outgoing = rawOutgoing
            .Select(x => new FriendRequestItemDto(
                x.Id,
                x.UserId,
                x.DisplayName,
                x.Username,
                x.AvatarUrl,
                nameof(FriendshipStatus.Pending),
                x.CreatedAtUtc.ToUniversalTime()))
            .ToList();

        return TypedResults.Ok(new FriendRequestsResponseDto(incoming, outgoing));
    }

    private static async Task<Results<Created<FriendRequestDto>, BadRequest<string>, NotFound, Conflict<string>>> CreateRequestAsync(
        Guid targetUserId,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);
        if (await Restrictions.SilencedUntilAsync(db, userId, timeProvider.GetUtcNow(), ct) is { } until)
        {
            return TypedResults.BadRequest(Restrictions.SilencedMessage(until));
        }

        if (targetUserId == userId)
        {
            return TypedResults.BadRequest("Um jogador não pode adicionar a si mesmo como amigo.");
        }

        var target = await db.Users
            .AsNoTracking()
            .Where(u => u.Id == targetUserId)
            .Select(u => new { u.AllowFriendRequests })
            .FirstOrDefaultAsync(ct);

        if (target is null)
        {
            return TypedResults.NotFound();
        }

        var existing = await db.Friendships
            .AsNoTracking()
            .Where(f =>
                (f.RequesterId == userId && f.AddresseeId == targetUserId) ||
                (f.RequesterId == targetUserId && f.AddresseeId == userId))
            .Select(f => new { f.Id, f.Status })
            .FirstOrDefaultAsync(ct);

        if (existing is not null)
        {
            var conflictMessage = existing.Status == FriendshipStatus.Accepted
                ? "Vocês já são amigos."
                : "Já existe um pedido de amizade pendente entre os jogadores.";
            return TypedResults.Conflict(conflictMessage);
        }

        if (!target.AllowFriendRequests)
        {
            return TypedResults.Conflict("Este jogador não está recebendo pedidos de amizade.");
        }

        var nowUtc = timeProvider.GetUtcNow();

        try
        {
            var friendship = Friendship.CreatePending(userId, targetUserId, nowUtc);
            var notification = Notification.Create(
                targetUserId,
                userId,
                NotificationType.FriendRequestReceived,
                friendship.Id,
                nowUtc);

            db.Friendships.Add(friendship);
            db.Notifications.Add(notification);
            await db.SaveChangesAsync(ct);
            await AbuseWatch.FriendRequestSentAsync(db, userId, nowUtc, ct);

            var dto = new FriendRequestDto(
                friendship.Id,
                friendship.RequesterId,
                friendship.AddresseeId,
                nameof(FriendshipStatus.Pending),
                friendship.CreatedAtUtc,
                friendship.RespondedAtUtc);

            return TypedResults.Created($"/api/friends/requests/{friendship.Id}", dto);
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }
    }

    private static async Task<Results<Ok<FriendRequestDto>, NotFound, Conflict<string>, ProblemHttpResult>> AcceptRequestAsync(
        Guid requestId,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);
        var friendship = await db.Friendships.FirstOrDefaultAsync(f => f.Id == requestId, ct);

        if (friendship is null)
        {
            return TypedResults.NotFound();
        }

        if (friendship.AddresseeId != userId)
        {
            return TypedResults.Problem(
                title: "Sem permissão",
                detail: "Apenas o destinatário pode aceitar o pedido de amizade.",
                statusCode: StatusCodes.Status403Forbidden);
        }

        if (friendship.Status == FriendshipStatus.Accepted)
        {
            return TypedResults.Conflict("Pedido de amizade já foi aceito.");
        }

        var nowUtc = timeProvider.GetUtcNow();
        friendship.Accept(userId, nowUtc);

        var pendingNotifications = await db.Notifications
            .Where(n =>
                n.ReferenceId == friendship.Id &&
                n.RecipientUserId == userId &&
                n.Type == NotificationType.FriendRequestReceived &&
                !n.IsRead)
            .ToListAsync(ct);

        foreach (var notif in pendingNotifications)
        {
            notif.MarkAsRead();
        }

        db.Notifications.Add(Notification.Create(
            friendship.RequesterId,
            userId,
            NotificationType.FriendRequestAccepted,
            friendship.Id,
            nowUtc));

        await db.SaveChangesAsync(ct);

        return TypedResults.Ok(new FriendRequestDto(
            friendship.Id,
            friendship.RequesterId,
            friendship.AddresseeId,
            nameof(FriendshipStatus.Accepted),
            friendship.CreatedAtUtc,
            friendship.RespondedAtUtc));
    }

    private static async Task<Results<NoContent, NotFound, Conflict<string>, ProblemHttpResult>> DeleteRequestAsync(
        Guid requestId,
        ClaimsPrincipal user,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(user);
        var friendship = await db.Friendships.FirstOrDefaultAsync(f => f.Id == requestId, ct);

        if (friendship is null)
        {
            return TypedResults.NotFound();
        }

        if (friendship.RequesterId != userId && friendship.AddresseeId != userId)
        {
            return TypedResults.Problem(
                title: "Sem permissão",
                detail: "Apenas os participantes do pedido podem recusá-lo ou cancelá-lo.",
                statusCode: StatusCodes.Status403Forbidden);
        }

        if (friendship.Status != FriendshipStatus.Pending)
        {
            return TypedResults.Conflict("Este pedido já foi aceito. Use a remoção de amizade.");
        }

        var relatedNotifications = await db.Notifications
            .Where(n => n.ReferenceId == friendship.Id && n.Type == NotificationType.FriendRequestReceived)
            .ToListAsync(ct);

        db.Notifications.RemoveRange(relatedNotifications);
        db.Friendships.Remove(friendship);
        await db.SaveChangesAsync(ct);
        // Só conta quando quem recebeu recusa; cancelar o próprio pedido não é recusa.
        if (friendship.AddresseeId == userId)
        {
            await AbuseWatch.FriendRequestRefusedAsync(db, friendship.RequesterId, timeProvider.GetUtcNow(), ct);
        }

        return TypedResults.NoContent();
    }
}
