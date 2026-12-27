using Application.DTOs;
using Domain.Enums;

namespace Api.Features.Friends;

internal sealed record FriendshipLink(Guid Id, Guid RequesterId, Guid AddresseeId, FriendshipStatus Status);

internal static class FriendRelations
{
    /// <summary>Relação de <paramref name="userId"/> com cada outra pessoa; amizade aceita tem prioridade.</summary>
    public static Dictionary<Guid, (string Status, Guid? Id)> ByOtherUser(
        IEnumerable<FriendshipLink> links,
        Guid userId) =>
        links
            .OrderByDescending(f => f.Status == FriendshipStatus.Accepted)
            .DistinctBy(f => f.RequesterId == userId ? f.AddresseeId : f.RequesterId)
            .ToDictionary(
                f => f.RequesterId == userId ? f.AddresseeId : f.RequesterId,
                f => (StatusFor(f, userId), (Guid?)f.Id));

    private static string StatusFor(FriendshipLink link, Guid userId)
    {
        if (link.Status == FriendshipStatus.Accepted)
        {
            return FriendshipRelationStatus.Accepted;
        }

        return link.RequesterId == userId
            ? FriendshipRelationStatus.OutgoingPending
            : FriendshipRelationStatus.IncomingPending;
    }
}
