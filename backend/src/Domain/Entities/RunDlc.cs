using Domain.Enums;
using Domain.Exceptions;
using Domain.Services;

namespace Domain.Entities;

/// <summary>A marcação de uma DLC dentro de uma run do jogo base. A plataforma é a da run.</summary>
public sealed class RunDlc
{
    public const string BaseStillQueuedMessage = "Para começar a DLC, o jogo base precisa sair de Quero Jogar.";

    private RunDlc() { }

    public Guid Id { get; private set; }
    public Guid CampaignRunId { get; private set; }
    public Guid DlcId { get; private set; }
    public GameStatus Status { get; private set; }
    public int? CompletedYear { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset? CompletedAtUtc { get; private set; }
    /// <summary>Gravado na primeira conclusão; só conta enquanto a DLC estiver zerada.</summary>
    public int? XpAwarded { get; private set; }

    public static RunDlc Create(CampaignRun run, Guid dlcId, DateTimeOffset now)
    {
        if (dlcId == Guid.Empty)
        {
            throw new DomainException("DlcId é obrigatório.");
        }

        return new RunDlc
        {
            Id = Guid.CreateVersion7(),
            CampaignRunId = run.Id,
            DlcId = dlcId,
            Status = GameStatus.WantToPlay,
            CreatedAtUtc = now
        };
    }

    public void ChangeStatus(
        CampaignRun run,
        GameStatus status,
        int? completedYear,
        int? releaseYear,
        DateTimeOffset now)
    {
        if (!Enum.IsDefined(status))
        {
            throw new DomainException("Status de jogo inválido.");
        }

        if (status != GameStatus.WantToPlay && run.Status == GameStatus.WantToPlay)
        {
            throw new DomainException(BaseStillQueuedMessage);
        }

        var year = status == GameStatus.Completed ? completedYear : null;
        var minYear = Math.Min(now.Year, releaseYear ?? CampaignRun.MinCompletedYear);
        if (year < minYear || year > now.Year)
        {
            throw new DomainException($"Ano de conclusão deve estar entre {minYear} e {now.Year}.");
        }

        Status = status;
        CompletedYear = year;
        CompletedAtUtc = status == GameStatus.Completed ? CompletedAtUtc ?? now : null;
    }

    /// <summary>Sessão registrada na DLC: passa a Jogando, mas nunca desfaz um zerado.</summary>
    public void OnSessionRecorded(CampaignRun run, DateTimeOffset now)
    {
        if (Status is GameStatus.WantToPlay or GameStatus.Paused)
        {
            ChangeStatus(run, GameStatus.Playing, null, null, now);
        }
    }

    /// <param name="alreadyAwarded">A mesma DLC já rendeu XP noutra run.</param>
    public void AwardXp(bool alreadyAwarded)
    {
        if (Status == GameStatus.Completed)
        {
            XpAwarded ??= alreadyAwarded
                ? PlayerProgressionCalculator.SamePlatformReplayXp
                : PlayerProgressionCalculator.CompletedDlcXp;
        }
    }
}
