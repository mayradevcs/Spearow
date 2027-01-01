namespace Domain.Entities;

public sealed class FeedReaction
{
    public const int MaxKeyLength = 32;

    private FeedReaction() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public Guid ActivityId { get; private set; }
    public string Action { get; private set; } = string.Empty;
    public string Reaction { get; private set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static FeedReaction Create(Guid userId, Guid activityId, string action, string reaction, DateTimeOffset createdAtUtc) =>
        new()
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            ActivityId = activityId,
            Action = action,
            Reaction = reaction,
            CreatedAtUtc = createdAtUtc.ToUniversalTime()
        };

    public void Change(string reaction) => Reaction = reaction;
}
