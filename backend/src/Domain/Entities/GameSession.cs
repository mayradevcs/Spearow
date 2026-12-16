using Domain.Exceptions;

namespace Domain.Entities;

public sealed class GameSession
{
    public const int MinDurationMinutes = 15;
    public const int MaxDurationMinutes = 1440;
    public const int MaxCheckpointLength = 140;

    private GameSession() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public Guid GameId { get; private set; }
    public Guid? CampaignRunId { get; private set; }
    public int DurationMinutes { get; private set; }
    public DateTimeOffset PlayedAt { get; private set; }
    public string? CheckpointNote { get; private set; }

    public static GameSession Create(
        Guid userId,
        Guid gameId,
        int durationMinutes,
        DateTimeOffset playedAt,
        string? checkpointNote = null,
        Guid? campaignRunId = null)
    {
        if (userId == Guid.Empty)
        {
            throw new DomainException("UserId é obrigatório.");
        }

        if (gameId == Guid.Empty)
        {
            throw new DomainException("GameId é obrigatório.");
        }

        ValidateDuration(durationMinutes);
        var cleanNote = NormalizeCheckpointNote(checkpointNote);

        return new GameSession
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            GameId = gameId,
            CampaignRunId = campaignRunId,
            DurationMinutes = durationMinutes,
            PlayedAt = playedAt,
            CheckpointNote = cleanNote
        };
    }

    public void Update(int durationMinutes, string? checkpointNote, DateTimeOffset? playedAt = null)
    {
        ValidateDuration(durationMinutes);
        DurationMinutes = durationMinutes;
        CheckpointNote = NormalizeCheckpointNote(checkpointNote);

        if (playedAt.HasValue)
        {
            PlayedAt = playedAt.Value;
        }
    }

    private static void ValidateDuration(int durationMinutes)
    {
        if (durationMinutes < MinDurationMinutes || durationMinutes > MaxDurationMinutes)
        {
            throw new DomainException($"A duração da sessão deve estar entre {MinDurationMinutes} e {MaxDurationMinutes} minutos.");
        }
    }

    private static string? NormalizeCheckpointNote(string? checkpointNote)
    {
        var cleanNote = string.IsNullOrWhiteSpace(checkpointNote) ? null : checkpointNote.Trim();
        if (cleanNote is { Length: > MaxCheckpointLength })
        {
            throw new DomainException($"O checkpoint deve ter no máximo {MaxCheckpointLength} caracteres.");
        }

        return cleanNote;
    }
}
