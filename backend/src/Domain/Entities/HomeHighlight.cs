namespace Domain.Entities;

/// <summary>O jogo do momento no topo do Início. Existe no máximo um; sem ele, vale o padrão do site.</summary>
public sealed class HomeHighlight
{
    private HomeHighlight() { }

    public Guid Id { get; private set; }
    public Guid GameId { get; private set; }
    public string ArtUrl { get; private set; } = string.Empty;

    public static HomeHighlight Create(Guid gameId, string artUrl) =>
        new() { Id = Guid.CreateVersion7(), GameId = gameId, ArtUrl = artUrl };

    public void Change(Guid gameId, string artUrl)
    {
        GameId = gameId;
        ArtUrl = artUrl;
    }
}
