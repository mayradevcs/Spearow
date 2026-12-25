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

export function formatCampaignHours(minutes?: number | null): string | null {
  if (minutes == null || !Number.isFinite(minutes) || minutes <= 0) {
    return null;
  }
  const baseHours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  const hours = Math.max(
    1,
    remainingMinutes > 30 ? baseHours + 1 : baseHours
  );
  return `${hours}h`;
}

export function formatAverageCampaignTime(game: {
  mainStoryMinutes?: number | null;
  explorerMinutes?: number | null;
  timeToBeatNormallyMinutes?: number | null;
}): string | null {
  return (
    formatCampaignHours(game.mainStoryMinutes) ??
    formatCampaignHours(game.explorerMinutes) ??
    formatCampaignHours(game.timeToBeatNormallyMinutes)
  );
}

const PLATFORM_ABBREVIATIONS: Record<string, string> = {
  "PC (Microsoft Windows)": "PC",
  PC: "PC",
  "PlayStation 5": "PS5",
  "PlayStation 4": "PS4",
  "PlayStation 3": "PS3",
  "PlayStation 2": "PS2",
  PlayStation: "PS1",
  "Xbox Series X|S": "XSX",
  "Xbox Series": "XSX",
  "Xbox One": "XOne",
  "Xbox 360": "X360",
  "Nintendo Switch": "Switch",
  "Nintendo Switch 2": "Switch 2",
  "Super Nintendo": "SNES",
  "Nintendo 64": "N64",
  "Nintendo DS": "NDS",
  "Nintendo 3DS": "3DS",
  "Wii U": "Wii U",
  "PlayStation Portable": "PSP",
  "PS Vita": "Vita",
  macOS: "Mac",
  Linux: "Linux",
  Mobile: "Mobile",
  Android: "Android",
  iOS: "iOS",
  "Portátil": "Portátil",
  Emulador: "Emulador",
  "Retrô": "Retrô",
  Retro: "Retrô",
};

export function abbreviatePlatform(platform: string): string {
  const trimmed = platform.trim();
  return PLATFORM_ABBREVIATIONS[trimmed] ?? (trimmed.length > 12 ? `${trimmed.slice(0, 11)}…` : trimmed);
}

function parseIsoDateParts(isoDate: string): [number, number, number] | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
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
  const parts = parseIsoDateParts(dateIso);
  if (!parts) return dateIso;
  const datePart = `${parts[0]}-${String(parts[1]).padStart(2, "0")}-${String(parts[2]).padStart(2, "0")}`;

  const todayParts = parseIsoDateParts(todayIso);
  const todayPart = todayParts
    ? `${todayParts[0]}-${String(todayParts[1]).padStart(2, "0")}-${String(todayParts[2]).padStart(2, "0")}`
    : todayIso;

  if (datePart === todayPart) return "Hoje";
  const yesterday = getYesterdayIso(todayPart);
  if (yesterday && datePart === yesterday) return "Ontem";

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

export function formatRelativeTimePtBr(
  playedAtIso: string,
  now: Date = new Date()
): string {
  const date = new Date(playedAtIso);
  if (Number.isNaN(date.getTime())) {
    return playedAtIso;
  }

  const rtfAuto = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
  const rtfAlways = new Intl.RelativeTimeFormat("pt-BR", { numeric: "always" });
  const diffSeconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(diffSeconds);

  let formatted: string;
  if (abs < 45) {
    formatted = rtfAuto.format(0, "second");
  } else if (abs < 60) {
    formatted = rtfAlways.format(diffSeconds, "second");
  } else if (abs < 3600) {
    formatted = rtfAlways.format(Math.round(diffSeconds / 60), "minute");
  } else if (abs < 86400) {
    formatted = rtfAlways.format(Math.round(diffSeconds / 3600), "hour");
  } else if (abs < 86400 * 7) {
    formatted = rtfAlways.format(Math.round(diffSeconds / 86400), "day");
  } else if (abs < 86400 * 30) {
    formatted = rtfAlways.format(Math.round(diffSeconds / (86400 * 7)), "week");
  } else if (abs < 86400 * 365) {
    formatted = rtfAlways.format(Math.round(diffSeconds / (86400 * 30)), "month");
  } else {
    formatted = rtfAlways.format(Math.round(diffSeconds / (86400 * 365)), "year");
  }

  return formatted.replace(/\u00a0/g, " ");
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

export function formatAccountDateTimePtBr(iso?: string | null): string {
  if (!iso) return "Não disponível";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return "Não disponível";
  }
  const formatted = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
  return formatted.replace(", ", " às ");
}

export function formatShortDatePtBr(iso?: string | null): string | null {
  if (!iso) return null;
  const part = iso.slice(0, 10);
  const [y, m, d] = part.split("-");
  if (!y || !m || !d) return null;
  return `${d}/${m}/${y}`;
}

export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

export function slugifyText(value: string, fallback = "game"): string {
  const slug = value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || fallback;
}
