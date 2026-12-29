using Application.Contracts;

namespace Application.Abstractions;

public interface IGameArtProvider
{
    Task<IReadOnlyList<GameArtDto>> GetHeroesAsync(string title, int releaseYear, CancellationToken ct);
}
