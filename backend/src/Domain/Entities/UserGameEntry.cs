using Domain.Enums;
using Domain.Exceptions;

namespace Domain.Entities;

public sealed class UserGameEntry
{
    private readonly List<GameProgressLog> _logs = [];

    private UserGameEntry() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public Guid GameId { get; private set; }
    public Game? Game { get; private set; }
    public string Platform { get; private set; } = string.Empty;
    public ShelfStatus Status { get; private set; }
    public int PercentageReached { get; private set; }
    public bool CompletedMainStory { get; private set; }
    public bool Completed100Percent { get; private set; }
    public int? CompletionYear { get; private set; }
    public string? LastCheckpointNote { get; private set; }

    public IReadOnlyList<GameProgressLog> Logs => _logs;

    public static UserGameEntry Create(
        Guid userId,
        Game game,
        string platform,
        ShelfStatus initialStatus)
    {
        if (initialStatus == ShelfStatus.Finalizados)
        {
            throw new DomainException("Não é permitido adicionar um jogo diretamente em Finalizados.");
        }

        var available = game.GetAvailableShelfPlatforms();
        var matchedPlatform = available.FirstOrDefault(p =>
            string.Equals(p, platform?.Trim(), StringComparison.OrdinalIgnoreCase));

        if (matchedPlatform is null)
        {
            throw new DomainException("Plataforma inválida para este jogo.");
        }

        return new UserGameEntry
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            GameId = game.Id,
            Game = game,
            Platform = matchedPlatform,
            Status = initialStatus,
            PercentageReached = 0
        };
    }

    public GameProgressLog RecordSession(
        int durationMinutes,
        string? checkpointNote,
        DateOnly sessionDate)
    {
        if (durationMinutes < 15 || durationMinutes > 1440 || durationMinutes % 15 != 0)
        {
            throw new DomainException("A duração da sessão deve ser entre 15 e 1440 minutos, em múltiplos de 15.");
        }

        var log = GameProgressLog.Create(
            UserId,
            Id,
            PercentageReached,
            durationMinutes,
            checkpointNote,
            sessionDate);

        _logs.Add(log);

        if (Status is ShelfStatus.QueroJogar or ShelfStatus.Pausados)
        {
            Status = ShelfStatus.JogandoAgora;
        }

        if (!string.IsNullOrWhiteSpace(log.Note))
        {
            LastCheckpointNote = log.Note;
        }

        return log;
    }

    public GameProgressLog LogProgress(
        int percentageReached,
        int? minutesPlayed,
        string? note,
        DateOnly sessionDate)
    {
        if (percentageReached < 0 || percentageReached > 100)
        {
            throw new DomainException("A porcentagem de progresso deve estar entre 0 e 100.");
        }

        if (minutesPlayed is < 0)
        {
            throw new DomainException("Os minutos jogados não podem ser negativos.");
        }

        PercentageReached = percentageReached;

        var log = GameProgressLog.Create(
            UserId,
            Id,
            percentageReached,
            minutesPlayed is > 0 ? minutesPlayed : null,
            note,
            sessionDate);

        _logs.Add(log);

        if (minutesPlayed is > 0 && Status is ShelfStatus.QueroJogar or ShelfStatus.Pausados)
        {
            Status = ShelfStatus.JogandoAgora;
        }

        if (!string.IsNullOrWhiteSpace(log.Note))
        {
            LastCheckpointNote = log.Note;
        }

        return log;
    }

    public void MoveTo(ShelfStatus nextStatus, string? checkpointNote = null)
    {
        if (nextStatus == ShelfStatus.Finalizados)
        {
            throw new DomainException("Use a conclusão manual para mover um jogo para Finalizados.");
        }

        if (!string.IsNullOrWhiteSpace(checkpointNote))
        {
            var cleanNote = checkpointNote.Trim();
            if (cleanNote.Length > UserGame.MaxCheckpointLength)
            {
                throw new DomainException($"O checkpoint deve ter no máximo {UserGame.MaxCheckpointLength} caracteres.");
            }
            LastCheckpointNote = cleanNote;
        }

        Status = nextStatus;
    }

    public void Complete(
        bool completedMainStory,
        bool completed100Percent,
        int? completionYear,
        int gameReleaseYear,
        TimeProvider timeProvider)
    {
        var currentYear = timeProvider.GetUtcNow().Year;
        if (completionYear.HasValue)
        {
            var minYear = Math.Max(1970, gameReleaseYear);
            if (completionYear.Value < minYear || completionYear.Value > currentYear)
            {
                throw new DomainException(
                    $"Ano de conclusão deve estar entre {minYear} e {currentYear}.");
            }
        }

        CompletedMainStory = completedMainStory;
        Completed100Percent = completed100Percent;
        CompletionYear = completionYear;
        Status = ShelfStatus.Finalizados;
    }
}
