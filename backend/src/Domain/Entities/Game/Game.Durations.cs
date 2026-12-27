using Domain.Exceptions;

namespace Domain.Entities;

public sealed partial class Game
{
    public bool NeedsDurationSync() =>
        DurationSyncedAtUtc is null ||
        (string.Equals(DurationSource, "igdb", StringComparison.OrdinalIgnoreCase) &&
         MainStoryMinutes is null);

    public void ApplySyncedDurations(
        int? mainStoryMinutes,
        int? explorerMinutes,
        int? completionistMinutes,
        string? source,
        DateTimeOffset syncedAtUtc)
    {
        if (string.Equals(DurationSource, "manual", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        DurationSyncedAtUtc = syncedAtUtc;

        if (!string.IsNullOrWhiteSpace(source))
        {
            MainStoryMinutes = mainStoryMinutes is >= 0 ? mainStoryMinutes : null;
            ExplorerMinutes = explorerMinutes is >= 0 ? explorerMinutes : null;
            CompletionistMinutes = completionistMinutes is >= 0 ? completionistMinutes : null;
            DurationSource = NormalizeOptionalText(source.ToLowerInvariant(), 16);
        }
    }

    /// <summary>Completa só o que está vazio, sem tocar no que já foi gravado.</summary>
    public void FillMissingDurations(
        int? mainStoryMinutes,
        int? explorerMinutes,
        int? completionistMinutes,
        string? source,
        DateTimeOffset syncedAtUtc)
    {
        if (string.Equals(DurationSource, "manual", StringComparison.OrdinalIgnoreCase)
            || (mainStoryMinutes ?? explorerMinutes ?? completionistMinutes) is null)
        {
            return;
        }

        MainStoryMinutes ??= NormalizeDuration(mainStoryMinutes);
        ExplorerMinutes ??= NormalizeDuration(explorerMinutes);
        CompletionistMinutes ??= NormalizeDuration(completionistMinutes);
        DurationSource ??= NormalizeOptionalText(source?.ToLowerInvariant(), 16) ?? "igdb";
        DurationSyncedAtUtc ??= syncedAtUtc;
    }

    public void SetManualDurations(
        int? mainStoryMinutes,
        int? explorerMinutes,
        int? completionistMinutes,
        DateTimeOffset updatedAtUtc)
    {
        if (mainStoryMinutes < 0 || explorerMinutes < 0 || completionistMinutes < 0)
        {
            throw new DomainException("As estimativas de duração devem ser maiores ou iguais a zero.");
        }

        MainStoryMinutes = mainStoryMinutes;
        ExplorerMinutes = explorerMinutes;
        CompletionistMinutes = completionistMinutes;
        DurationSource = "manual";
        DurationSyncedAtUtc = updatedAtUtc;
    }
}
