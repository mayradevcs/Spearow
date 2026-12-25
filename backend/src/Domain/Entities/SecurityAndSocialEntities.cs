using Domain.Enums;
using Domain.Exceptions;

namespace Domain.Entities;

public sealed class Friendship
{
    private Friendship() { }

    public Guid Id { get; private set; }
    public Guid RequesterId { get; private set; }
    public Guid AddresseeId { get; private set; }
    public FriendshipStatus Status { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset? RespondedAtUtc { get; private set; }

    public static Friendship CreatePending(Guid requesterId, Guid addresseeId, DateTimeOffset createdAtUtc)
    {
        if (requesterId == addresseeId)
        {
            throw new DomainException("Um jogador não pode adicionar a si mesmo como amigo.");
        }

        return new Friendship
        {
            Id = Guid.CreateVersion7(),
            RequesterId = requesterId,
            AddresseeId = addresseeId,
            Status = FriendshipStatus.Pending,
            CreatedAtUtc = createdAtUtc.ToUniversalTime(),
            RespondedAtUtc = null
        };
    }

    public void Accept(Guid actingUserId, DateTimeOffset respondedAtUtc)
    {
        if (actingUserId != AddresseeId)
        {
            throw new DomainException("Apenas o destinatário pode aceitar o pedido de amizade.");
        }

        if (Status == FriendshipStatus.Accepted)
        {
            throw new DomainException("Pedido de amizade já foi aceito.");
        }

        Status = FriendshipStatus.Accepted;
        RespondedAtUtc = respondedAtUtc.ToUniversalTime();
    }
}

public sealed class RefreshToken
{
    private RefreshToken() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public Guid FamilyId { get; private set; }
    public string TokenHashSha256 { get; private set; } = string.Empty;
    public DateTimeOffset ExpiresAt { get; private set; }
    public DateTimeOffset? RevokedAt { get; private set; }
    public bool IsRotated { get; private set; }
    public string? UserAgent { get; private set; }
    public DateTimeOffset? IssuedAtUtc { get; private set; }

    public static RefreshToken Create(
        Guid userId,
        Guid familyId,
        string tokenHashSha256,
        DateTimeOffset expiresAt,
        string? userAgent = null,
        DateTimeOffset? issuedAtUtc = null) =>
        new()
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            FamilyId = familyId,
            TokenHashSha256 = tokenHashSha256,
            ExpiresAt = expiresAt,
            UserAgent = userAgent is { Length: > 300 } ? userAgent[..300] : userAgent,
            IssuedAtUtc = issuedAtUtc
        };

    public void MarkRotated() => IsRotated = true;
    public void Revoke(DateTimeOffset now) => RevokedAt = now;
}

public sealed class EmailVerificationToken
{
    private EmailVerificationToken() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public string TokenHashSha256 { get; private set; } = string.Empty;
    public DateTimeOffset ExpiresAt { get; private set; }
    public DateTimeOffset? ConsumedAt { get; private set; }

    public static EmailVerificationToken Create(Guid userId, string tokenHashSha256, DateTimeOffset expiresAt) =>
        new()
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            TokenHashSha256 = tokenHashSha256,
            ExpiresAt = expiresAt
        };

    public void Consume(DateTimeOffset now) => ConsumedAt = now;
}
