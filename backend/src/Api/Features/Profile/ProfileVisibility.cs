using System.Security.Claims;
using Application.DTOs;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Profile;

internal sealed record ViewerFriendshipRelation(
    string FriendshipStatus,
    Guid? FriendshipId,
    bool CanViewFullProfile);

internal static class ProfileVisibility
{
    internal static Guid? TryGetUserId(ClaimsPrincipal user)
    {
        var raw = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub");
        return Guid.TryParse(raw, out var id) ? id : null;
    }

    internal static async Task<bool> CanViewFullProfileAsync(
        AppDbContext db,
        Guid? viewerUserId,
        Guid targetUserId,
        CancellationToken ct)
    {
        if (!viewerUserId.HasValue)
        {
            return false;
        }

        if (viewerUserId.Value == targetUserId)
        {
            return true;
        }

        return await db.Friendships
            .AsNoTracking()
            .AnyAsync(
                f => f.Status == FriendshipStatus.Accepted &&
                     ((f.RequesterId == viewerUserId.Value && f.AddresseeId == targetUserId) ||
                      (f.RequesterId == targetUserId && f.AddresseeId == viewerUserId.Value)),
                ct);
    }

    /// <summary>Lista de amigos: o próprio jogador sempre; os demais conforme a escolha dele.</summary>
    internal static bool CanViewFriends(
        FriendListVisibility visibility,
        bool isOwner,
        bool isProfilePublic,
        bool canViewFullProfile) =>
        isOwner || visibility switch
        {
            FriendListVisibility.Everyone => isProfilePublic || canViewFullProfile,
            FriendListVisibility.Friends => canViewFullProfile,
            _ => false
        };

    /// <summary>Estante e diário: o próprio jogador, ou amigos quando ele compartilha a atividade.</summary>
    internal static async Task<bool> CanViewActivityAsync(
        AppDbContext db,
        Guid? viewerUserId,
        Guid targetUserId,
        bool showActivityToFriends,
        CancellationToken ct) =>
        (viewerUserId == targetUserId || showActivityToFriends) &&
        await CanViewFullProfileAsync(db, viewerUserId, targetUserId, ct);

    internal static async Task<ViewerFriendshipRelation> ResolveViewerRelationAsync(
        AppDbContext db,
        Guid? viewerUserId,
        Guid targetUserId,
        CancellationToken ct)
    {
        if (!viewerUserId.HasValue)
        {
            return new ViewerFriendshipRelation(FriendshipRelationStatus.None, null, false);
        }

        if (viewerUserId.Value == targetUserId)
        {
            return new ViewerFriendshipRelation(FriendshipRelationStatus.None, null, true);
        }

        var friendship = await db.Friendships
            .AsNoTracking()
            .Where(f =>
                (f.RequesterId == viewerUserId.Value && f.AddresseeId == targetUserId) ||
                (f.RequesterId == targetUserId && f.AddresseeId == viewerUserId.Value))
            .Select(f => new { f.Id, f.RequesterId, f.AddresseeId, f.Status })
            .FirstOrDefaultAsync(ct);

        if (friendship is null)
        {
            return new ViewerFriendshipRelation(FriendshipRelationStatus.None, null, false);
        }

        if (friendship.Status == FriendshipStatus.Accepted)
        {
            return new ViewerFriendshipRelation(FriendshipRelationStatus.Accepted, friendship.Id, true);
        }

        return friendship.RequesterId == viewerUserId.Value
            ? new ViewerFriendshipRelation(FriendshipRelationStatus.OutgoingPending, friendship.Id, false)
            : new ViewerFriendshipRelation(FriendshipRelationStatus.IncomingPending, friendship.Id, false);
    }
}
