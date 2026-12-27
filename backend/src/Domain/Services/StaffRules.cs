using Domain.Enums;

namespace Domain.Services;

/// <summary>Quem pode fazer o quê com quem. A ordem de <see cref="UserRole"/> é a hierarquia.</summary>
public static class StaffRules
{
    public static readonly int[] SilenceDays = [1, 7, 30];

    /// <summary>Quem mexe com outras pessoas precisa das duas etapas; contribuidor só sugere.</summary>
    public static bool RequiresTwoFactor(UserRole role) => role >= UserRole.Moderator;

    public static UserRole MinimumFor(SanctionKind kind) => kind switch
    {
        SanctionKind.Warning or SanctionKind.Silence => UserRole.Moderator,
        SanctionKind.Block => UserRole.Admin,
        _ => UserRole.Owner
    };

    /// <summary>Só se age sobre quem está abaixo.</summary>
    public static bool CanApply(UserRole actor, UserRole target, SanctionKind kind) =>
        actor > target && actor >= MinimumFor(kind);

    /// <summary>Uma punição nunca substitui outra igual ou mais pesada; advertência vale sempre.</summary>
    public static bool Aggravates(SanctionKind next, SanctionKind? current) =>
        next == SanctionKind.Warning || current is null || next > current;
}
