namespace Domain.Entities;

/// <summary>O que a moderação decidiu sobre um jogo do catálogo, pelo id da IGDB.</summary>
public sealed class GameRuling
{
    public const string HiddenMessage = "Este item foi retirado do catálogo pela moderação.";
    public const int MaxTitleLength = 200;

    private GameRuling() { }

    public Guid Id { get; private set; }
    public long IgdbId { get; private set; }
    public string Title { get; private set; } = string.Empty;
    public bool IsHidden { get; private set; }
    /// <summary>Remake que só muda o gráfico: id do original, e o XP vale como o de um remaster.</summary>
    public long? SameAsIgdbId { get; private set; }
    public string UpdatedBy { get; private set; } = string.Empty;
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static GameRuling Create(long igdbId, string title) => new()
    {
        Id = Guid.CreateVersion7(),
        IgdbId = igdbId,
        Title = title.Length > MaxTitleLength ? title[..MaxTitleLength] : title
    };

    public void Decide(bool hidden, long? sameAsIgdbId, string by, DateTimeOffset now)
    {
        IsHidden = hidden;
        SameAsIgdbId = sameAsIgdbId;
        UpdatedBy = by;
        UpdatedAtUtc = now;
    }
}
