using Application.Abstractions;
using Domain.Entities;
using Domain.Services;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.ExternalApis.Durations;

public sealed class SeedDurationProvider(AppDbContext db) : IGameDurationProvider
{
    public async Task<GameDurationEstimate?> ResolveAsync(
        long igdbId,
        string title,
        int? releaseYear,
        string? developer,
        CancellationToken ct = default)
    {
        var normalizedTitle = GameTitleNormalizer.Normalize(title);
        if (string.IsNullOrWhiteSpace(normalizedTitle))
        {
            return null;
        }

        var candidates = await db.DurationCatalogEntries
            .AsNoTracking()
            .Where(e => e.NormalizedTitle == normalizedTitle)
            .ToListAsync(ct);

        var validCandidates = candidates
            .Where(c => c.MainStoryMinutes.HasValue || c.ExplorerMinutes.HasValue || c.CompletionistMinutes.HasValue)
            .ToList();

        if (validCandidates.Count == 0)
        {
            return null;
        }

        var selected = validCandidates.Count == 1
            ? validCandidates[0]
            : SelectBestMatch(validCandidates, releaseYear, developer);

        return new GameDurationEstimate(
            selected.MainStoryMinutes,
            selected.ExplorerMinutes,
            selected.CompletionistMinutes,
            "seed");
    }

    private static DurationCatalogEntry SelectBestMatch(
        IReadOnlyList<DurationCatalogEntry> candidates,
        int? releaseYear,
        string? developer)
    {
        var normalizedDeveloper = GameTitleNormalizer.Normalize(developer);

        return candidates
            .OrderByDescending(c => ScoreCandidate(c, releaseYear, normalizedDeveloper))
            .ThenBy(c => c.Id)
            .First();
    }

    private static int ScoreCandidate(
        DurationCatalogEntry candidate,
        int? releaseYear,
        string normalizedTargetDeveloper)
    {
        var score = 0;

        if (releaseYear is > 0 && candidate.ReleaseYear is > 0)
        {
            var diff = Math.Abs(candidate.ReleaseYear.Value - releaseYear.Value);
            score += diff switch
            {
                0 => 100,
                1 => 60,
                _ => Math.Max(0, 20 - diff)
            };
        }

        if (!string.IsNullOrWhiteSpace(normalizedTargetDeveloper) &&
            !string.IsNullOrWhiteSpace(candidate.Developer))
        {
            var normalizedCandidateDev = GameTitleNormalizer.Normalize(candidate.Developer);
            if (!string.IsNullOrWhiteSpace(normalizedCandidateDev))
            {
                if (string.Equals(normalizedCandidateDev, normalizedTargetDeveloper, StringComparison.Ordinal))
                {
                    score += 80;
                }
                else if (normalizedCandidateDev.Contains(normalizedTargetDeveloper, StringComparison.Ordinal) ||
                         normalizedTargetDeveloper.Contains(normalizedCandidateDev, StringComparison.Ordinal))
                {
                    score += 50;
                }
            }
        }

        if (candidate.MainStoryMinutes.HasValue) score += 1;
        if (candidate.ExplorerMinutes.HasValue) score += 1;
        if (candidate.CompletionistMinutes.HasValue) score += 1;

        return score;
    }
}
