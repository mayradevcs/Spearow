using Domain.Exceptions;

namespace Domain.Entities;

public sealed class GameProgressLog
{
    public const int MaxCheckpointLength = 140;

    private GameProgressLog() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public Guid UserGameEntryId { get; private set; }
    public int PercentageReached { get; private set; }
    public int? MinutesPlayed { get; private set; }
    public string? Note { get; private set; }
    public DateOnly SessionDate { get; private set; }

    public static GameProgressLog Create(
        Guid userId,
        Guid userGameEntryId,
        int percentageReached,
        int? minutesPlayed,
        string? note,
        DateOnly sessionDate)
    {
        var cleanNote = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
        if (cleanNote is { Length: > MaxCheckpointLength })
        {
            throw new DomainException($"O checkpoint deve ter no máximo {MaxCheckpointLength} caracteres.");
        }

        return new GameProgressLog
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            UserGameEntryId = userGameEntryId,
            PercentageReached = percentageReached,
            MinutesPlayed = minutesPlayed,
            Note = cleanNote,
            SessionDate = sessionDate
        };
    }
}
