using Application.Abstractions;

namespace Infrastructure.ExternalApis.Durations;

public sealed class CompositeGameDurationProvider(
    SeedDurationProvider seedProvider,
    IgdbTimeToBeatProvider igdbProvider) : IGameDurationProvider
{
    public async Task<GameDurationEstimate?> ResolveAsync(
        long igdbId,
        string title,
        int? releaseYear,
        string? developer,
        CancellationToken ct = default)
    {
        var seedResult = await seedProvider.ResolveAsync(igdbId, title, releaseYear, developer, ct);
        if (seedResult is not null)
        {
            return seedResult;
        }

        return await igdbProvider.ResolveAsync(igdbId, title, releaseYear, developer, ct);
    }
}
