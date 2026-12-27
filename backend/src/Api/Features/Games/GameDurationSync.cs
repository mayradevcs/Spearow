using Application.Abstractions;
using Domain.Entities;

namespace Api.Features.Games;

internal static class GameDurationSync
{
    /// <summary>Preenche as durações quando o jogo precisa; devolve se alterou a entidade.</summary>
    public static async Task<bool> ApplyIfNeededAsync(
        Game game,
        IGameDurationProvider durationProvider,
        DateTimeOffset now,
        CancellationToken ct)
    {
        if (!game.NeedsDurationSync())
        {
            return false;
        }

        var estimate = await durationProvider.ResolveAsync(
            game.IgdbId,
            game.Title,
            game.ReleaseYear > 0 ? game.ReleaseYear : null,
            game.Developer,
            ct);

        game.ApplySyncedDurations(
            estimate?.MainStoryMinutes,
            estimate?.ExplorerMinutes,
            estimate?.CompletionistMinutes,
            estimate?.Source,
            now);

        return true;
    }
}
