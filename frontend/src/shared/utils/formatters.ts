export function formatHoursDecimal(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return "0 h";
  }
  const hours = minutes / 60;
  const rounded = Math.round(hours * 10) / 10;
  const formatted = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(1).replace(".", ",");
  return `${formatted} h`;
}

export function formatDurationCompact(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return "0m";
  }
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function parseIsoDateParts(isoDate: string): [number, number, number] | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function getYesterdayIso(todayIso: string): string | null {
  const parts = parseIsoDateParts(todayIso);
  if (!parts) return null;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function formatRelativeDate(dateIso: string, todayIso: string): string {
  if (dateIso === todayIso) return "Hoje";
  const yesterday = getYesterdayIso(todayIso);
  if (yesterday && dateIso === yesterday) return "Ontem";

  const parts = parseIsoDateParts(dateIso);
  if (!parts) return dateIso;
  const [y, m, d] = parts;
  return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
}

export function formatShortChartDate(dateIso: string, todayIso: string): string {
  if (dateIso === todayIso) return "Hoje";
  const yesterday = getYesterdayIso(todayIso);
  if (yesterday && dateIso === yesterday) return "Ontem";

  const parts = parseIsoDateParts(dateIso);
  if (!parts) return dateIso;
  const [, m, d] = parts;
  return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
}

export function getAvatarInitials(displayName?: string | null): string {
  const words = (displayName ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "SP";
  return words
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

export function getFirstName(displayName?: string | null): string {
  const first = (displayName ?? "").trim().split(/\s+/).filter(Boolean)[0];
  return first || "Jogador";
}
