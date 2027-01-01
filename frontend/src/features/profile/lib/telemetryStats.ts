import type {
  AnalyticsDto,
  DistributionItemDto,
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
  last7,
  playingCount,
  completedCount,
}: {
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto | null;
  last7: ReturnType<typeof buildDailyActivityMap>["last7"];
  playingCount: number;
  completedCount: number;
}) {
  const playedThisWeekCount = (() => {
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

  const pausedCount = shelf.filter((entry) => entry.status === "pausados").length;

  const replayedCompletedCount = shelf.filter((entry) => {
    const completedRuns =
      entry.runs?.filter((run) => run.status === "finalizados").length ?? 0;
    if (completedRuns > 1) return true;
    return entry.status === "finalizados" && entry.replayCount > 0;
  }).length;

  const genreSource =
    analytics && analytics.genreDistribution.length > 0
      ? analytics.genreDistribution
      : buildFallbackDistribution(shelf, (entry) => entry.genres ?? []);

  return {
    playedThisWeekCount,
    pausedCount,
    replayedCompletedCount,
    topGenres: genreSource.slice(0, 4),
    totalSessions: analytics?.totalSessions ?? 0,
    effectivePlayingCount: playingCount,
    effectiveCompletedCount: completedCount,
  };
}
