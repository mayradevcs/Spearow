using Application.DTOs;
using Domain.Enums;
using Domain.Services;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Profile;

public static partial class ProfileEndpoints
{
    private static async Task<PublicPlayingNowDto?> ResolvePlayingNowAsync(
        AppDbContext db,
        Guid userId,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var playingEntries = await db.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == userId && ug.Status == GameStatus.Playing)
            .Join(
                db.Games.AsNoTracking(),
                ug => ug.GameId,
                g => g.Id,
                (ug, g) => new
                {
                    ug.GameId,
                    g.Title,
                    CoverUrl = string.IsNullOrWhiteSpace(g.CoverUrl) ? null : g.CoverUrl,
                    ug.Platform,
                    ug.PlayedPlatform,
                    ug.UpdatedAt
                })
            .ToListAsync(ct);

        if (playingEntries.Count == 0)
        {
            return null;
        }

        var playingGameIds = playingEntries.Select(e => e.GameId).Distinct().ToList();
        var sessionStats = await db.GameSessions
            .AsNoTracking()
            .Where(s => s.UserId == userId && playingGameIds.Contains(s.GameId))
            .GroupBy(s => s.GameId)
            .Select(g => new
            {
                GameId = g.Key,
                Count = g.Count(),
                LastPlayedAt = (DateTimeOffset?)g.Max(s => s.PlayedAt)
            })
            .ToDictionaryAsync(x => x.GameId, ct);

        var cutoff = timeProvider.GetUtcNow().AddDays(-14);

        var latest = playingEntries
            .Select(entry =>
            {
                sessionStats.TryGetValue(entry.GameId, out var stat);
                var lastActivity = stat?.LastPlayedAt is not null && stat.LastPlayedAt > entry.UpdatedAt
                    ? stat.LastPlayedAt.Value
                    : entry.UpdatedAt;
                return new { entry, stat, lastActivity };
            })
            .Where(x => x.lastActivity >= cutoff)
            .OrderByDescending(x => x.lastActivity)
            .FirstOrDefault();

        if (latest is null)
        {
            return null;
        }

        var normalizedPlatform = PlatformNormalizer.NormalizeUserPlatformOrDefault(
            latest.entry.PlayedPlatform ?? latest.entry.Platform);

        return new PublicPlayingNowDto(
            latest.entry.GameId,
            latest.entry.Title,
            latest.entry.CoverUrl,
            normalizedPlatform,
            latest.stat?.Count ?? 0,
            latest.lastActivity.ToUniversalTime());
    }

    private static async Task<ProfileSessionsResponseDto> BuildProfileSessionsResponseAsync(
        AppDbContext db,
        Guid userId,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var today = ProductCalendar.DayOf(timeProvider.GetUtcNow());

        var userGamesByGameId = (await db.UserGames
            .AsNoTracking()
            .Where(ug => ug.UserId == userId)
            .Select(ug => new
            {
                ug.Id,
                ug.GameId,
                ug.Platform,
                ug.PlayedPlatform
            })
            .ToListAsync(ct))
            .DistinctBy(x => x.GameId)
            .ToDictionary(x => x.GameId);

        var dlcs = await db.Dlcs.AsNoTracking()
            .Where(d => db.GameSessions.Any(s => s.UserId == userId && s.DlcId == d.Id))
            .Select(d => new { d.Id, d.Name, d.CoverUrl })
            .ToDictionaryAsync(d => d.Id, ct);

        var rawSessions = await db.GameSessions
            .AsNoTracking()
            .Where(s => s.UserId == userId)
            .Join(
                db.Games.AsNoTracking(),
                s => s.GameId,
                g => g.Id,
                (s, g) => new
                {
                    s.Id,
                    s.GameId,
                    g.Title,
                    CoverUrl = string.IsNullOrWhiteSpace(g.CoverUrl) ? null : g.CoverUrl,
                    s.DurationMinutes,
                    s.CheckpointNote,
                    s.PlayedAt,
                    s.DlcId
                })
            .ToListAsync(ct);

        var items = rawSessions
            .OrderByDescending(s => s.PlayedAt)
            .ThenByDescending(s => s.Id)
            .Select(s =>
            {
                userGamesByGameId.TryGetValue(s.GameId, out var ug);
                var platform = PlatformNormalizer.NormalizeUserPlatformOrDefault(ug?.PlayedPlatform ?? ug?.Platform);

                var dlc = s.DlcId is { } dlcId ? dlcs.GetValueOrDefault(dlcId) : null;

                return new ProfileSessionTimelineItemDto(
                    s.Id,
                    ug?.Id ?? s.GameId,
                    s.GameId,
                    s.Title,
                    s.CoverUrl,
                    platform,
                    s.DurationMinutes,
                    s.CheckpointNote,
                    ProductCalendar.DayOf(s.PlayedAt),
                    s.PlayedAt.ToUniversalTime(),
                    dlc?.Name,
                    dlc?.CoverUrl);
            })
            .ToList();

        return new ProfileSessionsResponseDto(
            today,
            items.Count,
            items.Sum(i => i.MinutesPlayed ?? 0),
            items);
    }
}
