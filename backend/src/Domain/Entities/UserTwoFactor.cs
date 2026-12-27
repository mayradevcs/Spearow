namespace Domain.Entities;

/// <summary>Verificação em duas etapas de uma conta. Só vale depois de ativada com um código.</summary>
public sealed class UserTwoFactor
{
    private UserTwoFactor() { }

    public Guid UserId { get; private set; }

    /// <summary>Segredo TOTP cifrado; nunca é guardado em claro.</summary>
    public string ProtectedSecret { get; private set; } = string.Empty;

    public DateTimeOffset? EnabledAtUtc { get; private set; }

    /// <summary>Janela do último código aceito: o mesmo código não entra duas vezes.</summary>
    public long LastUsedStep { get; private set; }

    public List<string> RecoveryCodeHashes { get; private set; } = [];

    /// <summary>Impede que duas requisições gastem o mesmo código ao mesmo tempo.</summary>
    public int Version { get; private set; }

    public bool IsEnabled => EnabledAtUtc is not null;

    public static UserTwoFactor Create(Guid userId, string protectedSecret) =>
        new() { UserId = userId, ProtectedSecret = protectedSecret };

    /// <summary>Refaz a configuração que ainda não foi ativada.</summary>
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
