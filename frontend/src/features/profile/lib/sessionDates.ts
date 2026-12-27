export function resolveTodayIso(todayDate?: string | null): string {
  return todayDate && /^\d{4}-\d{2}-\d{2}$/.test(todayDate)
    ? todayDate
    : new Date().toISOString().slice(0, 10);
}

export function parseTimestampMs(iso?: string | null): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  if (!Number.isNaN(parsed)) return parsed;
  const day = iso.slice(0, 10);
  const parts = day.split("-").map(Number);
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    return Date.UTC(parts[0]!, parts[1]! - 1, parts[2]!);
  }
  return 0;
}
