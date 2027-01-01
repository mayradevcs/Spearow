using Domain.Enums;
using Domain.Exceptions;

namespace Domain.Entities;

public sealed class CampaignRun
{
    public const int MaxPlatformLength = 60;
    public const int MinCompletedYear = 1970;

    private CampaignRun() { }

    public Guid Id { get; private set; }
    public Guid UserGameId { get; private set; }
    public string Platform { get; private set; } = string.Empty;
    public GameStatus Status { get; private set; }
    public CompletionTier CompletionTier { get; private set; }
    public int? CompletedYear { get; private set; }
    public bool IsReplay { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset? CompletedAtUtc { get; private set; }
    public DateTimeOffset? StartedAtUtc { get; private set; }

    public int? XpAwarded { get; private set; }

    public static CampaignRun Create(
        Guid userGameId,
        string platform,
        GameStatus status,
        CompletionTier? completionTier,
        int? completedYear,
        bool isReplay,
        DateTimeOffset createdAtUtc,
        DateTimeOffset? completedAtUtc = null)
    {
        if (userGameId == Guid.Empty)
        {
            throw new DomainException("UserGameId é obrigatório.");
        }

        if (!Enum.IsDefined(status))
        {
            throw new DomainException("Status de jogo inválido.");
        }

        if (completionTier.HasValue && !Enum.IsDefined(completionTier.Value))
        {
            throw new DomainException("Nível de conclusão inválido.");
        }

        var cleanPlatform = status == GameStatus.WantToPlay ? string.Empty : NormalizePlatform(platform);
        ValidateCompletedYear(completedYear, createdAtUtc.Year);

        CompletionTier effectiveTier;
        int? effectiveCompletedYear;
        DateTimeOffset? effectiveCompletedAtUtc;

        if (status == GameStatus.Completed)
        {
            effectiveTier = completionTier is null or CompletionTier.None
                ? CompletionTier.MainStory
                : completionTier.Value;
            effectiveCompletedYear = completedYear;
            effectiveCompletedAtUtc = completedAtUtc ?? createdAtUtc;
        }
        else
        {
            effectiveTier = CompletionTier.None;
            effectiveCompletedYear = null;
            effectiveCompletedAtUtc = null;
        }

        return new CampaignRun
        {
            Id = Guid.CreateVersion7(),
            UserGameId = userGameId,
            Platform = cleanPlatform,
            Status = status,
            CompletionTier = effectiveTier,
            CompletedYear = effectiveCompletedYear,
            IsReplay = isReplay,
            CreatedAtUtc = createdAtUtc,
            CompletedAtUtc = effectiveCompletedAtUtc,
            StartedAtUtc = status == GameStatus.Playing ? createdAtUtc : null
        };
    }

    public void Update(
        GameStatus? status,
        CompletionTier? completionTier,
        int? completedYear,
        DateTimeOffset now,
        bool clearCompletedYear = false)
    {
        if (status.HasValue && !Enum.IsDefined(status.Value))
        {
            throw new DomainException("Status de jogo inválido.");
        }

        if (completionTier.HasValue && !Enum.IsDefined(completionTier.Value))
        {
            throw new DomainException("Nível de conclusão inválido.");
        }

        ValidateCompletedYear(completedYear, now.Year);

        var nextStatus = status ?? Status;
        if (nextStatus == GameStatus.WantToPlay)
        {
            Platform = string.Empty;
        }
        else
        {
            NormalizePlatform(Platform);
        }

        if (nextStatus == GameStatus.Completed)
        {
            if (completionTier.HasValue)
            {
                CompletionTier = completionTier.Value == CompletionTier.None
                    ? CompletionTier.MainStory
                    : completionTier.Value;
            }
            else if (CompletionTier == CompletionTier.None)
            {
                CompletionTier = CompletionTier.MainStory;
            }

            if (clearCompletedYear)
            {
                CompletedYear = null;
            }
            else if (completedYear.HasValue)
            {
                CompletedYear = completedYear.Value;
            }

            CompletedAtUtc ??= now;
        }
        else
        {
            CompletionTier = CompletionTier.None;
            CompletedYear = null;
            CompletedAtUtc = null;
        }

        if (nextStatus == GameStatus.WantToPlay)
        {
            StartedAtUtc = null;
        }
        else if (nextStatus == GameStatus.Playing && Status == GameStatus.WantToPlay)
        {
            StartedAtUtc = now;
        }

        Status = nextStatus;
    }

    internal void AwardXp(int xp)
    {
        XpAwarded = xp;
    }

    internal void SetIsReplay(bool isReplay)
    {
        IsReplay = isReplay;
    }

    public void ClearCompletedYear()
    {
        CompletedYear = null;
    }

    public void UpdatePlatform(string platform)
    {
        Platform = NormalizePlatform(platform);
    }

    public void PromoteToPlaying(DateTimeOffset startedAt)
    {
        NormalizePlatform(Platform);

        if (Status == GameStatus.WantToPlay)
        {
            StartedAtUtc = startedAt;
        }

        if (Status is GameStatus.WantToPlay or GameStatus.Paused)
        {
            Status = GameStatus.Playing;
        }
    }

    public static string NormalizePlatform(string? platform)
    {
        var clean = (string.IsNullOrWhiteSpace(platform) ? null : platform.Trim()) ?? throw new DomainException("Plataforma é obrigatória.");
        if (clean.Length > MaxPlatformLength)
        {
            throw new DomainException($"A plataforma deve ter no máximo {MaxPlatformLength} caracteres.");
        }

        return clean;
    }

    private static void ValidateCompletedYear(int? completedYear, int referenceYear)
    {
        if (!completedYear.HasValue)
        {
            return;
        }

        if (completedYear.Value < MinCompletedYear || completedYear.Value > referenceYear)
        {
            throw new DomainException($"Ano de conclusão deve estar entre {MinCompletedYear} e {referenceYear}.");
        }
    }
}
