namespace Application.DTOs;

public static class FriendshipRelationStatus
{
    public const string None = "None";
    public const string OutgoingPending = "OutgoingPending";
    public const string IncomingPending = "IncomingPending";
    public const string Accepted = "Accepted";
}

public sealed record FriendActivityDto(
    Guid Id,
    string DisplayName,
    string Username,
    bool IsFriend,
    string CurrentGameTitle,
    string? CurrentGameGenre,
    int TodayMinutes,
    string LastActivityText,
    string FriendshipStatus = FriendshipRelationStatus.None,
    Guid? FriendshipId = null);

public sealed record FriendRequestDto(
    Guid Id,
    Guid RequesterId,
    Guid AddresseeId,
    string Status,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset? RespondedAtUtc);

public sealed record FriendRequestItemDto(
    Guid Id,
    Guid UserId,
    string DisplayName,
    string Username,
    string? AvatarUrl,
    string Status,
    DateTimeOffset CreatedAtUtc);

public sealed record FriendRequestsResponseDto(
    IReadOnlyList<FriendRequestItemDto> Incoming,
    IReadOnlyList<FriendRequestItemDto> Outgoing);

public sealed record NotificationItemDto(
    Guid Id,
    string Type,
    Guid ReferenceId,
    Guid ActorUserId,
    string ActorDisplayName,
    string ActorUsername,
    string? ActorAvatarUrl,
    bool IsRead,
    DateTimeOffset CreatedAtUtc,
    bool CanRespond,
    string? Message = null,
    string? ReferenceKind = null);

public sealed record NotificationsResponseDto(
    int UnreadCount,
    IReadOnlyList<NotificationItemDto> Items);
