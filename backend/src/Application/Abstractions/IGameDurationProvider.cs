namespace Application.Abstractions;

public sealed record GameDurationEstimate(
    int? MainStoryMinutes,
    int? ExplorerMinutes,
    int? CompletionistMinutes,
    string Source);

public interface IGameDurationProvider
{
    Task<GameDurationEstimate?> ResolveAsync(
        long igdbId,
        string title,
        int? releaseYear,
        string? developer,
        CancellationToken ct = default);
}
