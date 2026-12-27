namespace Domain.Entities;

public enum SuggestionField
{
    MainStory = 0,
    Explorer = 1,
    Completionist = 2,
    PlatformAdd = 3,
    PlatformRemove = 4,
    Cover = 5
}

public enum SuggestionStatus
{
    Pending = 0,
    Approved = 1,
    Rejected = 2
}

/// <summary>
/// Uma mudança proposta num jogo. Tempos guardam minutos; plataforma guarda o nome que entra ou sai;
/// capa guarda o caminho da imagem. A decisão fica junto, como histórico.
/// </summary>
public sealed class GameSuggestion
{
    public const int MaxNoteLength = 300;

    private GameSuggestion() { }

    public Guid Id { get; private set; }
    public Guid GameId { get; private set; }
    public Guid AuthorId { get; private set; }
    public string AuthorUsername { get; private set; } = string.Empty;
    public SuggestionField Field { get; private set; }
    public string? OldValue { get; private set; }
    public string NewValue { get; private set; } = string.Empty;
    public string? Note { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public SuggestionStatus Status { get; private set; }
    public string? DecidedByUsername { get; private set; }
    public DateTimeOffset? DecidedAtUtc { get; private set; }

    public static GameSuggestion Create(
        Guid gameId,
        Guid authorId,
        string authorUsername,
        SuggestionField field,
        string? oldValue,
        string newValue,
        string? note,
        DateTimeOffset now,
        Guid? id = null)
    {
        var cleanNote = note?.Trim();
        return new GameSuggestion
        {
            Id = id ?? Guid.CreateVersion7(),
            GameId = gameId,
            AuthorId = authorId,
            AuthorUsername = authorUsername,
            Field = field,
            OldValue = oldValue,
            NewValue = newValue,
            Note = string.IsNullOrEmpty(cleanNote) ? null : cleanNote[..Math.Min(cleanNote.Length, MaxNoteLength)],
            CreatedAtUtc = now.ToUniversalTime()
        };
    }

    public void Decide(bool approved, string actorUsername, DateTimeOffset now)
    {
        Status = approved ? SuggestionStatus.Approved : SuggestionStatus.Rejected;
        DecidedByUsername = actorUsername;
        DecidedAtUtc = now.ToUniversalTime();
    }
}
