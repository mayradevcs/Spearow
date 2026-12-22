using Application.Analytics;
using Application.DTOs;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Profile;

public static partial class ProfileEndpoints
{
    private static async Task<IReadOnlyList<TimelineYearSummaryDto>> ResolveTimelineByYearAsync(
        AppDbContext db,
        Guid userId,
        CancellationToken ct)
    {
        var completedRuns = await db.CampaignRuns
            .AsNoTracking()
            .Where(r => r.Status == GameStatus.Completed && r.CompletedYear != null)
            .Join(
                db.UserGames.AsNoTracking().Where(ug => ug.UserId == userId),
                r => r.UserGameId,
                ug => ug.Id,
                (r, ug) => new { r.CompletedYear, r.Platform, ug.GameId })
            .Join(
                db.Games.AsNoTracking(),
                x => x.GameId,
                g => g.Id,
                (x, g) => new
                {
                    Year = x.CompletedYear!.Value,
                    x.Platform,
                    g.Id,
                    g.Title,
                    CoverUrl = string.IsNullOrWhiteSpace(g.CoverUrl) ? null : g.CoverUrl,
                    g.Genres
                })
            .ToListAsync(ct);

        if (completedRuns.Count == 0)
        {
            return [];
        }

        return completedRuns
            .GroupBy(r => r.Year)
            .OrderBy(group => group.Key)
            .Select(group =>
            {
                var dominantPlatform = group
                    .Where(r => !string.IsNullOrWhiteSpace(r.Platform))
                    .GroupBy(r => r.Platform.Trim(), StringComparer.OrdinalIgnoreCase)
                    .OrderByDescending(pg => pg.Count())
                    .ThenBy(pg => pg.Key, StringComparer.OrdinalIgnoreCase)
                    .Select(pg => pg.Key)
                    .FirstOrDefault();

                var dominantGenre = group
                    .SelectMany(r => r.Genres ?? [])
                    .Where(genre => !string.IsNullOrWhiteSpace(genre))
                    .GroupBy(genre => genre.Trim(), StringComparer.OrdinalIgnoreCase)
                    .OrderByDescending(gg => gg.Count())
                    .ThenBy(gg => gg.Key, StringComparer.OrdinalIgnoreCase)
                    .Select(gg => gg.Key)
                    .FirstOrDefault();

                var games = group
                    .GroupBy(r => r.Id)
                    .Select(gg => gg.First())
                    .Select(g => new TimelineYearGameDto(g.Id, g.Title, g.CoverUrl))
                    .Take(18)
                    .ToList();

                return new TimelineYearSummaryDto(
                    Year: group.Key,
                    CompletedCount: group.Count(),
                    DominantPlatform: dominantPlatform,
                    DominantGenre: dominantGenre,
                    Games: games);
            })
            .ToList();
    }

    private static async Task<string?> ResolveDominantGenreAsync(
        AppDbContext db,
        Guid userId,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userGames = await db.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == userId)
            .Join(
                db.Games.AsNoTracking(),
                ug => ug.GameId,
                g => g.Id,
                (ug, g) => new AnalyticsCalculator.AnalyticsUserGameProjection(
                    ug.Id,
                    g.Id,
                    g.Title,
                    ug.Platform,
                    ug.PlayedPlatform,
                    g.Genres,
                    ug.Status))
            .ToListAsync(ct);

        if (userGames.Count > 0)
        {
            var sessions = await db.GameSessions
                .AsNoTracking()
                .Where(s => s.UserId == userId)
                .Select(s => new AnalyticsCalculator.AnalyticsSessionProjection(
                    s.Id,
                    s.GameId,
                    s.DurationMinutes,
                    s.CheckpointNote,
                    s.PlayedAt))
                .ToListAsync(ct);
            var analytics = AnalyticsCalculator.ComputeFromProjections(userGames, sessions, [], timeProvider);
            if (!string.IsNullOrWhiteSpace(analytics.DominantGenre))
            {
                return analytics.DominantGenre;
            }
        }

        return userGames
            .SelectMany(entry => entry.Genres)
            .Where(genre => !string.IsNullOrWhiteSpace(genre))
            .GroupBy(genre => genre, StringComparer.OrdinalIgnoreCase)
            .OrderByDescending(group => group.Count())
            .Select(group => group.Key)
            .FirstOrDefault();
    }
}
