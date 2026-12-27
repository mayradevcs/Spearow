import type {
  AnalyticsDto,
  DistributionItemDto,
  PublicTelemetrySummaryDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import type { buildDailyActivityMap } from "../../../shared/lib/activityStats";

function buildFallbackDistribution(
  shelf: ShelfEntryDto[],
  extractNames: (entry: ShelfEntryDto) => string[]
): DistributionItemDto[] {
  const eligible = shelf.filter(
    (entry) => entry.status === "jogando-agora" || entry.status === "finalizados"
  );
  if (eligible.length === 0) return [];

  const map = new Map<string, { gameCount: number; totalMinutes: number }>();

  for (const entry of eligible) {
    const minutes = entry.totalMinutes ?? 0;
    const seen = new Set<string>();
    for (const raw of extractNames(entry)) {
      const name = raw.trim();
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      const prev = map.get(name) ?? { gameCount: 0, totalMinutes: 0 };
      map.set(name, {
        gameCount: prev.gameCount + 1,
        totalMinutes: prev.totalMinutes + minutes,
      });
    }
  }

  const totalCount = eligible.length;
  return Array.from(map.entries())
    .map(([name, stats]) => ({
      name,
      gameCount: stats.gameCount,
      totalMinutes: stats.totalMinutes,
      sharePct: Math.round((stats.gameCount / totalCount) * 100),
    }))
    .sort(
      (a, b) =>
        b.gameCount - a.gameCount ||
        b.totalMinutes - a.totalMinutes ||
        a.name.localeCompare(b.name)
    );
}

export function buildTelemetryStats({
  shelf,
  analytics,
  telemetrySummary,
  last7,
  playingCount,
  wantToPlayCount,
  completedCount,
}: {
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto | null;
  telemetrySummary: PublicTelemetrySummaryDto | null;
  last7: ReturnType<typeof buildDailyActivityMap>["last7"];
  playingCount: number;
  wantToPlayCount: number;
  completedCount: number;
}) {
  const playedThisWeekCount = (() => {
    if (telemetrySummary) return telemetrySummary.playedThisWeekCount;
    const last7DateSet = new Set(last7.map((day) => day.date));
    const playedTitles = new Set<string>();
    for (const day of last7) {
      for (const title of day.games) {
        playedTitles.add(title.toLowerCase());
      }
    }
    for (const entry of shelf) {
      if (
        entry.lastSessionDate &&
        last7DateSet.has(entry.lastSessionDate.slice(0, 10))
      ) {
        playedTitles.add(entry.title.toLowerCase());
      }
    }
    return playedTitles.size;
  })();

  const pausedCount =
      telemetrySummary
        ? telemetrySummary.pausedCount
        : shelf.filter((entry) => entry.status === "pausados").length;

  const replayedCompletedCount =
      telemetrySummary
        ? telemetrySummary.replayedCount
        : shelf.filter((entry) => {
            const completedRuns =
              entry.runs?.filter((run) => run.status === "finalizados").length ?? 0;
            if (completedRuns > 1) return true;
            return entry.status === "finalizados" && entry.replayCount > 0;
          }).length;

  const topGenres = (() => {
    if (telemetrySummary) {
      return telemetrySummary.genres.slice(0, 4).map((g) => ({
        name: g.name,
        sharePct: g.sharePct,
        gameCount: g.count,
        totalMinutes: 0,
      }));
    }
    const source =
      analytics && analytics.genreDistribution.length > 0
        ? analytics.genreDistribution
        : buildFallbackDistribution(shelf, (entry) => entry.genres ?? []);
    return source.slice(0, 4);
  })();

  const platformDistribution = (() => {
    if (telemetrySummary) {
      return telemetrySummary.platforms.map((p) => ({
        name: p.name,
        sharePct: p.sharePct,
        gameCount: p.count,
        totalMinutes: 0,
      }));
    }
    return analytics && analytics.platformDistribution.length > 0
      ? analytics.platformDistribution
      : buildFallbackDistribution(shelf, (entry) => {
          const platform = entry.playedPlatform ?? entry.platform;
          return platform ? [platform] : [];
        });
  })();
  const topPlatforms = platformDistribution.slice(0, 4);
  const mostReplayedEntry =
      shelf.reduce<ShelfEntryDto | null>(
        (current, entry) =>
          entry.replayCount > (current?.replayCount ?? 0) ? entry : current,
        null
      );

  const totalSessions = telemetrySummary
    ? telemetrySummary.totalSessions
    : (analytics?.totalSessions ?? 0);
  const effectivePlayingCount = telemetrySummary
    ? telemetrySummary.playingCount
    : playingCount;
  const effectiveWantToPlayCount = telemetrySummary
    ? telemetrySummary.wantToPlayCount
    : wantToPlayCount;
  const effectiveCompletedCount = telemetrySummary
    ? telemetrySummary.completedCount
    : completedCount;

  const favoriteGenre = telemetrySummary
    ? telemetrySummary.favoriteGenre
      ? {
          name: telemetrySummary.favoriteGenre.name,
          sharePct: telemetrySummary.favoriteGenre.sharePct,
          gameCount: telemetrySummary.favoriteGenre.count,
        }
      : null
    : topGenres[0] ?? null;

  const mostReplayedDisplay = telemetrySummary
    ? telemetrySummary.mostReplayedFranchise
    : mostReplayedEntry
      ? {
          name: mostReplayedEntry.title,
          campaignsCount: mostReplayedEntry.replayCount + 1,
        }
      : null;

  const platformsCount = telemetrySummary
    ? telemetrySummary.platformsCount
    : platformDistribution.length;

  return {
    playedThisWeekCount,
    pausedCount,
    replayedCompletedCount,
    topGenres,
    topPlatforms,
    totalSessions,
    effectivePlayingCount,
    effectiveWantToPlayCount,
    effectiveCompletedCount,
    favoriteGenre,
    mostReplayedDisplay,
    platformsCount,
  };
}
