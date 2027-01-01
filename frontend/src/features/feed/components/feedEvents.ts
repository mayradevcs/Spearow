import type { FeedEntry } from "../api/feedApi";

const GAMES_PER_EVENT = 3;

const dayKey = (iso: string) => new Date(iso).toDateString();

function groupBy<T>(items: T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const entry of items) groups.set(key(entry), [...(groups.get(key(entry)) ?? []), entry]);
  return [...groups.values()];
}

function mergeStartedSessions(items: FeedEntry[]): FeedEntry[] {
  const merged = new Set<FeedEntry>();
  const result = items.map((item) => {
    if (item.action !== "StartedGame") return item;
    const sessions = items.filter(
      (other) =>
        other.action === "LoggedSession" &&
        !other.dlcName &&
        other.userId === item.userId &&
        other.gameId === item.gameId &&
        dayKey(other.occurredAtUtc) === dayKey(item.occurredAtUtc)
    );
    if (sessions.length === 0) return item;
    sessions.forEach((session) => merged.add(session));
    return {
      ...item,
      durationMinutes: sessions.reduce((total, session) => total + (session.durationMinutes ?? 0), 0),
      checkpointNote: sessions.find((session) => session.checkpointNote)?.checkpointNote ?? null,
      occurredAtUtc: sessions[0]!.occurredAtUtc,
      absorbed: sessions,
    };
  });
  return result
    .filter((item) => !merged.has(item))
    .sort((a, b) => Date.parse(b.occurredAtUtc) - Date.parse(a.occurredAtUtc));
}

export function buildEvents(items: FeedEntry[]) {
  return groupBy(
    mergeStartedSessions(items),
    (item) => `${item.userId}-${item.action}-${dayKey(item.occurredAtUtc)}`
  ).flatMap((entries) =>
    Array.from({ length: Math.ceil(entries.length / GAMES_PER_EVENT) }, (_, index) =>
      entries.slice(index * GAMES_PER_EVENT, (index + 1) * GAMES_PER_EVENT)
    )
  );
}
