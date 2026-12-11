using Domain.Enums;
using Domain.Exceptions;

namespace Domain.Entities;

public sealed class UserGame
{
    public const int MaxCheckpointLength = 140;

    private UserGame() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public Guid GameId { get; private set; }
    public GameStatus Status { get; private set; }
    public string? LastCheckpointNote { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    public static UserGame CreateInWantToPlay(Guid userId, Guid gameId, DateTimeOffset now)
    {
        if (userId == Guid.Empty)
        {
            throw new DomainException("UserId é obrigatório.");
        }

        if (gameId == Guid.Empty)
        {
            throw new DomainException("GameId é obrigatório.");
        }

        return new UserGame
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            GameId = gameId,
            Status = GameStatus.WantToPlay,
            LastCheckpointNote = null,
            UpdatedAt = now
        };
    }

    public void OnSessionRecorded(string? checkpointNote, DateTimeOffset playedAt)
    {
        if (Status == GameStatus.WantToPlay)
        {
            Status = GameStatus.Playing;
        }

        var cleanNote = string.IsNullOrWhiteSpace(checkpointNote) ? null : checkpointNote.Trim();
        if (cleanNote is { Length: > MaxCheckpointLength })
        {
            throw new DomainException($"O checkpoint deve ter no máximo {MaxCheckpointLength} caracteres.");
        }

        if (cleanNote is not null)
        {
            LastCheckpointNote = cleanNote;
        }

        UpdatedAt = playedAt;
    }

    public void ChangeStatus(GameStatus newStatus, DateTimeOffset now)
    {
        if (!Enum.IsDefined(newStatus))
        {
            throw new DomainException("Status de jogo inválido.");
        }

        Status = newStatus;
        UpdatedAt = now;
    }
}
