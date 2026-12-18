import type { AnalyticsDto, ShelfEntryDto } from "../api/types";
import { formatShortChartDate } from "./formatters";

export interface DayPoint {
  date: string;
  label: string;
  minutes: number;
  games: string[];
  hasActivity: boolean;
}

export interface RecentFeedItem {
  id: string;
  gameTitle: string;
  platform: string;
  minutesPlayed: number;
  note: string | null;
  sessionDate: string;
  coverUrl: string | null;
  entry: ShelfEntryDto | null;
}

function resolveBaseDate(todayDate?: string): Date {
  const iso =
    todayDate && /^\d{4}-\d{2}-\d{2}$/.test(todayDate)
      ? todayDate
      : new Date().toISOString().slice(0, 10);
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!));
}

export function buildDailyActivityMap(
  analytics: AnalyticsDto,
  shelf: ShelfEntryDto[]
): {
  days28: DayPoint[];
  last7: DayPoint[];
  streakDays: number;
  activeDays28: number;
} {
  const minutesByDate = new Map<string, number>();
  const gamesByDate = new Map<string, Set<string>>();
  const activeDates = new Set<string>();

  const addGame = (date: string, title: string) => {
    if (!date || !title) return;
    activeDates.add(date);
    let set = gamesByDate.get(date);
    if (!set) {
      set = new Set<string>();
      gamesByDate.set(date, set);
    }
    set.add(title);
  };

  for (const bar of analytics.sessionRhythm) {
    const key = bar.date.slice(0, 10);
    minutesByDate.set(key, Math.max(minutesByDate.get(key) ?? 0, bar.totalMinutes));
    if (bar.totalMinutes > 0) {
      activeDates.add(key);
    }
  }

  const summaries = [analytics.todaySummary, analytics.yesterdaySummary];
  for (const summary of summaries) {
    if (summary.date && summary.totalMinutes > 0) {
      const key = summary.date.slice(0, 10);
      minutesByDate.set(
        key,
        Math.max(minutesByDate.get(key) ?? 0, summary.totalMinutes)
      );
      activeDates.add(key);
      summary.gameTitles.forEach((t) => addGame(key, t));
    }
  }

  for (const session of analytics.recentSessions) {
    const key = session.sessionDate.slice(0, 10);
    activeDates.add(key);
    if (session.minutesPlayed && session.minutesPlayed > 0) {
      minutesByDate.set(
        key,
        Math.max(minutesByDate.get(key) ?? 0, session.minutesPlayed)
      );
    }
    addGame(key, session.gameTitle);
  }

  for (const entry of shelf) {
    for (const log of entry.logs) {
      const key = log.sessionDate.slice(0, 10);
      activeDates.add(key);
      if (log.minutesPlayed && log.minutesPlayed > 0) {
        minutesByDate.set(
          key,
          Math.max(minutesByDate.get(key) ?? 0, log.minutesPlayed)
        );
      }
      addGame(key, entry.title);
    }
    for (const run of entry.runs ?? []) {
      if (run.completedAtUtc) {
        const key = run.completedAtUtc.slice(0, 10);
        addGame(key, entry.title);
      }
    }
  }

  const endUtc = resolveBaseDate(analytics.todayDate);
  const todayIso = endUtc.toISOString().slice(0, 10);
  const days28: DayPoint[] = [];

  for (let offset = 27; offset >= 0; offset -= 1) {
    const dt = new Date(endUtc);
    dt.setUTCDate(dt.getUTCDate() - offset);
    const iso = dt.toISOString().slice(0, 10);
    const minutes = minutesByDate.get(iso) ?? 0;
    const games = Array.from(gamesByDate.get(iso) ?? []);
    days28.push({
      date: iso,
      label: formatShortChartDate(iso, todayIso),
      minutes,
      games,
      hasActivity: activeDates.has(iso) || minutes > 0 || games.length > 0,
    });
  }

  const last7 = days28.slice(-7);
  const activeDays28 = days28.filter((d) => d.minutes > 0).length;

  let streakDays = 0;
  const startOffset = days28[days28.length - 1]?.minutes ? 0 : 1;
  for (let i = days28.length - 1 - startOffset; i >= 0; i -= 1) {
    if ((days28[i]?.minutes ?? 0) > 0) {
      streakDays += 1;
    } else {
      break;
    }
  }

  return { days28, last7, streakDays, activeDays28 };
}

export function resolveShelfEntry(
  shelf: ShelfEntryDto[],
  shelfEntryId?: string | null,
  gameTitle?: string | null
): ShelfEntryDto | null {
  return (
    shelf.find(
      (entry) =>
        (shelfEntryId && entry.id === shelfEntryId) ||
        (gameTitle && entry.title === gameTitle)
    ) ?? null
  );
}

export function resolveTotalMinutes(
  analytics: AnalyticsDto,
  shelf: ShelfEntryDto[]
): number {
  return analytics.totalMinutes > 0
    ? analytics.totalMinutes
    : shelf.reduce((acc, item) => acc + item.totalMinutes, 0);
}

export function buildRecentSessionFeed(
  analytics: AnalyticsDto,
  shelf: ShelfEntryDto[],
  limit = 3
): RecentFeedItem[] {
  if (analytics.recentSessions.length > 0) {
    return analytics.recentSessions.slice(0, limit).map((session) => {
      const matched = resolveShelfEntry(
        shelf,
        session.shelfEntryId,
        session.gameTitle
      );
      return {
        id: session.id,
        gameTitle: session.gameTitle,
        platform: session.platform,
        minutesPlayed: session.minutesPlayed ?? 0,
        note: session.note,
        sessionDate: session.sessionDate,
        coverUrl: matched?.coverUrl ?? null,
        entry: matched,
      };
    });
  }

  const fallbackLogs: RecentFeedItem[] = [];
  for (const entry of shelf) {
    for (const log of entry.logs) {
      fallbackLogs.push({
        id: log.id,
        gameTitle: entry.title,
        platform: entry.playedPlatform ?? entry.platform,
        minutesPlayed: log.minutesPlayed ?? 0,
        note: log.note,
        sessionDate: log.sessionDate,
        coverUrl: entry.coverUrl || null,
        entry,
      });
    }
  }

  return fallbackLogs
    .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate))
    .slice(0, limit);
}

function parseUtcDateMs(isoDate: string): number {
  const isoDay = isoDate.slice(0, 10);
  const parts = isoDay.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return 0;
  return Date.UTC(parts[0]!, parts[1]! - 1, parts[2]!);
}

export function diffDaysFromReference(
  isoDate: string,
  referenceIso: string
): number {
  const targetMs = parseUtcDateMs(isoDate);
  const refMs = parseUtcDateMs(referenceIso);
  if (!targetMs || !refMs) return Number.MAX_SAFE_INTEGER;
  return Math.round((refMs - targetMs) / (1000 * 60 * 60 * 24));
}

export function formatActivityRelativeDate(
  isoDate: string,
  referenceIso: string
): string {
  const diff = diffDaysFromReference(isoDate, referenceIso);
  if (diff === 0) return "Hoje";
  if (diff === 1) return "Ontem";
  if (diff > 1 && diff < 14) return `${diff} dias atrás`;
  const parts = isoDate.slice(0, 10).split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}
