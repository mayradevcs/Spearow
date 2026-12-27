namespace Domain.Entities;

public sealed class UserTwoFactor
{
    private UserTwoFactor() { }

    public Guid UserId { get; private set; }

    public string ProtectedSecret { get; private set; } = string.Empty;

    public DateTimeOffset? EnabledAtUtc { get; private set; }

    public long LastUsedStep { get; private set; }

    public List<string> RecoveryCodeHashes { get; private set; } = [];

    public int Version { get; private set; }

    public bool IsEnabled => EnabledAtUtc is not null;

    public static UserTwoFactor Create(Guid userId, string protectedSecret) =>
        new() { UserId = userId, ProtectedSecret = protectedSecret };

    public void ReplaceSecret(string protectedSecret)
    {
        ProtectedSecret = protectedSecret;
        Version++;
    }

    public void Enable(IEnumerable<string> recoveryCodeHashes, DateTimeOffset now)
    {
        EnabledAtUtc = now.ToUniversalTime();
        ReplaceRecoveryCodes(recoveryCodeHashes);
    }

    public void ReplaceRecoveryCodes(IEnumerable<string> hashes)
    {
        RecoveryCodeHashes = [.. hashes];
        Version++;
    }

    public bool TryUseStep(long step)
    {
        if (step <= LastUsedStep) return false;

        LastUsedStep = step;
        Version++;
        return true;
    }

    public bool TryUseRecoveryCode(string hash)
    {
        if (!RecoveryCodeHashes.Contains(hash)) return false;

        ReplaceRecoveryCodes(RecoveryCodeHashes.Where(h => h != hash));
        return true;
    }
}
