using System.Security.Cryptography;
using System.Text;
using Domain.Enums;

namespace Domain.Entities;

/// <summary>Código de uso único enviado por e-mail (redefinição de senha e troca de e-mail).</summary>
public sealed class EmailCode
{
    public const int MaxFailedAttempts = 5;
    public static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(15);

    private EmailCode() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public EmailCodePurpose Purpose { get; private set; }
    public string CodeHashSha256 { get; private set; } = string.Empty;
    public string? NewEmail { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset ExpiresAt { get; private set; }
    public DateTimeOffset? ConsumedAt { get; private set; }
    public int FailedAttempts { get; private set; }

    public static EmailCode Create(
        Guid userId,
        EmailCodePurpose purpose,
        string codeHashSha256,
        DateTimeOffset now,
        string? newEmail = null) =>
        new()
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            Purpose = purpose,
            CodeHashSha256 = codeHashSha256,
            NewEmail = newEmail,
            CreatedAtUtc = now.ToUniversalTime(),
            ExpiresAt = now.ToUniversalTime().Add(Lifetime)
        };

    public bool TryConsume(string codeHashSha256, DateTimeOffset now)
    {
        if (ConsumedAt.HasValue || ExpiresAt < now || FailedAttempts >= MaxFailedAttempts)
        {
            return false;
        }

        if (!CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(codeHashSha256),
                Encoding.UTF8.GetBytes(CodeHashSha256)))
        {
            FailedAttempts++;
            return false;
        }

        ConsumedAt = now;
        return true;
    }

    public void Consume(DateTimeOffset now) => ConsumedAt = now;
}
