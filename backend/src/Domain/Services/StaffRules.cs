using Domain.Enums;

namespace Domain.Services;

public static class StaffRules
{
    public static readonly int[] SilenceDays = [1, 7, 30];

    public static bool RequiresTwoFactor(UserRole role) => role >= UserRole.Moderator;

    public static UserRole MinimumFor(SanctionKind kind) => kind switch
    {
        SanctionKind.Warning or SanctionKind.Silence => UserRole.Moderator,
        SanctionKind.Block => UserRole.Admin,
        _ => UserRole.Owner
    };

    public static bool CanApply(UserRole actor, UserRole target, SanctionKind kind) =>
        actor > target && actor >= MinimumFor(kind);

    public static bool Aggravates(SanctionKind next, SanctionKind? current) =>
        next == SanctionKind.Warning || current is null || next > current;
}
