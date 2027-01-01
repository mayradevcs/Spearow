using Domain.Enums;

namespace Domain.Entities;

public sealed class Notification
{
    public const int MaxMessageLength = 400;

    private Notification() { }

    public Guid Id { get; private set; }
    public Guid RecipientUserId { get; private set; }
    public Guid ActorUserId { get; private set; }
    public NotificationType Type { get; private set; }
    public Guid ReferenceId { get; private set; }
    public string? ReferenceKind { get; private set; }
    public string? Message { get; private set; }
    public bool IsRead { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static Notification Create(
        Guid recipientUserId,
        Guid actorUserId,
        NotificationType type,
        Guid referenceId,
        DateTimeOffset createdAtUtc,
        string? message = null,
        string? referenceKind = null) =>
        new()
        {
            Id = Guid.CreateVersion7(),
            RecipientUserId = recipientUserId,
            ActorUserId = actorUserId,
            Type = type,
            ReferenceId = referenceId,
            ReferenceKind = referenceKind,
            Message = message is { Length: > MaxMessageLength } ? message[..MaxMessageLength] : message,
            IsRead = false,
            CreatedAtUtc = createdAtUtc.ToUniversalTime()
        };

    public void MarkAsRead() => IsRead = true;

    public void Rewrite(Guid actorUserId, string message)
    {
        ActorUserId = actorUserId;
        Message = message;
    }

    public void Resurface(DateTimeOffset now)
    {
        IsRead = false;
        CreatedAtUtc = now.ToUniversalTime();
    }
}
