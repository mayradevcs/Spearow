import type { ShelfEntryDto } from "../../../shared/api/types";
import {
  compareCanonicalPlatforms,
  normalizeCanonicalPlatform,
} from "../../../shared/constants/platforms";

export type ShelfDateFilterValue =
  | "all"
  | "recent-2020s"
  | "decade-2010s"
  | "classics"
  | "active-30d"
  | "no-sessions"
  | `release:${number}`
  | `completed:${number}`;

export type ShelfGameTypeFilterValue =
  | "all"
  | "duration:short"
  | "duration:medium"
  | "duration:long"
  | "style:indie"
  | "style:rpg"
  | "style:action-adventure"
  | "style:strategy"
  | "style:platform-metroidvania"
  | "style:horror-survival"
  | `platform:${string}`;

export type ShelfSortOption =
  | "recent"
  | "most-played"
  | "release-desc"
  | "release-asc"
  | "title-asc"
  | "shortest-ttb";

export interface ShelfFilterState {
  query: string;
  platform: string;
  genre: string;
  theme: string;
  developer: string;
  dateFilter: ShelfDateFilterValue;
  gameType: ShelfGameTypeFilterValue;
  sortBy: ShelfSortOption;
}

export const DEFAULT_SHELF_FILTERS: ShelfFilterState = {
  query: "",
  platform: "all",
  genre: "all",
  theme: "all",
  developer: "all",
  dateFilter: "all",
  gameType: "all",
  sortBy: "recent",
};

export interface FilterOptionItem {
  value: string;
  label: string;
  count?: number;
  hint?: string;
}

export interface FilterOptionGroup {
  label: string;
  options: FilterOptionItem[];
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function getEntryTimeToBeatMinutes(entry: ShelfEntryDto): number | null {
  const candidate =
    entry.mainStoryMinutes ??
    entry.explorerMinutes ??
    entry.completionistMinutes ??
    entry.timeToBeatNormallyMinutes ??
    entry.timeToBeatCompletelyMinutes ??
    null;
  return candidate && candidate > 0 ? candidate : null;
}

export function getEntryCompletionYear(entry: ShelfEntryDto): number | null {
  return entry.completionYear ?? entry.completion?.completionYear ?? null;
}

export function classifyGameStyles(entry: ShelfEntryDto): string[] {
  const joined = entry.genres.map(normalizeText);
  const styles = new Set<string>();

  for (const g of joined) {
    if (g.includes("indie")) {
      styles.add("style:indie");
    }
    if (
      g.includes("rpg") ||
      g.includes("role") ||
      g.includes("jrpg") ||
      g.includes("narrativ") ||
      g.includes("visual novel")
    ) {
      styles.add("style:rpg");
    }
    if (
      g.includes("acao") ||
      g.includes("action") ||
      g.includes("aventura") ||
      g.includes("adventure") ||
      g.includes("shooter") ||
      g.includes("tiro") ||
      g.includes("hack") ||
      g.includes("luta") ||
      g.includes("fighting")
    ) {
      styles.add("style:action-adventure");
    }
    if (
      g.includes("estrategia") ||
      g.includes("strategy") ||
      g.includes("tatic") ||
      g.includes("tactic") ||
      g.includes("turno") ||
      g.includes("turn-based") ||
      g.includes("puzzle") ||
      g.includes("quebra-cabeca") ||
      g.includes("simulador") ||
      g.includes("simulator")
    ) {
      styles.add("style:strategy");
    }
    if (
      g.includes("plataforma") ||
      g.includes("platform") ||
      g.includes("metroidvania") ||
      g.includes("arcade")
    ) {
      styles.add("style:platform-metroidvania");
    }
    if (
      g.includes("terror") ||
      g.includes("horror") ||
      g.includes("sobreviv") ||
      g.includes("survival")
    ) {
      styles.add("style:horror-survival");
    }
  }

  return Array.from(styles);
}

export function classifyCampaignDuration(
  entry: ShelfEntryDto
): "duration:short" | "duration:medium" | "duration:long" | null {
  const ttb = getEntryTimeToBeatMinutes(entry);
  if (!ttb) return null;
  if (ttb <= 600) return "duration:short";
  if (ttb <= 1800) return "duration:medium";
  return "duration:long";
}

function isWithinLastDays(
  isoDate: string | null | undefined,
  days: number,
  nowMs: number
): boolean {
  if (!isoDate) return false;
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) return false;
  const diffDays = (nowMs - parsed) / 86_400_000;
  return diffDays >= -1 && diffDays <= days;
}

function extractListTagOptions(
  entries: ShelfEntryDto[],
  getValues: (entry: ShelfEntryDto) => string[]
): FilterOptionItem[] {
  const counts = new Map<string, { label: string; count: number }>();

  for (const entry of entries) {
    const seenInEntry = new Set<string>();
    for (const raw of getValues(entry)) {
      const clean = raw.trim();
      if (!clean) continue;
      const key = normalizeText(clean);
      if (!key || seenInEntry.has(key)) continue;
      seenInEntry.add(key);

      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { label: clean, count: 1 });
      }
    }
  }

  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "pt-BR"))
    .map(({ label, count }) => ({
      value: label,
      label,
      count,
    }));
}

export function extractGenreOptions(entries: ShelfEntryDto[]): FilterOptionItem[] {
  return extractListTagOptions(entries, (entry) => entry.genres ?? []);
}

export function getEntryFilterPlatforms(entry: ShelfEntryDto): string[] {
  const unique = new Map<string, string>();
  const hasRuns = Boolean(entry.runs && entry.runs.length > 0);
  const rawValues = hasRuns
    ? entry.runs.map((r) => r.platform)
    : [
        entry.playedPlatform,
        entry.platform,
        ...(entry.platforms ?? []),
        ...(entry.officialPlatforms ?? []),
      ];

  for (const raw of rawValues) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    const canonical = hasRuns
      ? (normalizeCanonicalPlatform(trimmed) ?? trimmed)
      : normalizeCanonicalPlatform(trimmed);
    if (!canonical) continue;
    const key = canonical.toLowerCase();
    if (!unique.has(key)) {
      unique.set(key, canonical);
    }
  }

  return Array.from(unique.values()).sort(compareCanonicalPlatforms);
}

export function extractPlatformOptions(entries: ShelfEntryDto[]): FilterOptionItem[] {
  const counts = new Map<string, number>();

  for (const entry of entries) {
    for (const canonical of getEntryFilterPlatforms(entry)) {
      counts.set(canonical, (counts.get(canonical) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .sort((a, b) => compareCanonicalPlatforms(a[0], b[0]))
    .map(([platform, count]) => ({
      value: platform,
      label: platform,
      count,
    }));
}

export function extractThemeOptions(entries: ShelfEntryDto[]): FilterOptionItem[] {
  return extractListTagOptions(entries, (entry) => entry.themes ?? []);
}

export function extractDeveloperOptions(entries: ShelfEntryDto[]): FilterOptionItem[] {
  return extractListTagOptions(entries, (entry) =>
    entry.developer ? [entry.developer] : []
  );
}

export function extractDateFilterGroups(
  entries: ShelfEntryDto[],
  isCompletedTab: boolean,
  nowMs: number = Date.now()
): FilterOptionGroup[] {
  const groups: FilterOptionGroup[] = [];

  if (isCompletedTab) {
    const completionCounts = new Map<number, number>();
    for (const entry of entries) {
      const year = getEntryCompletionYear(entry);
      if (year && year > 0) {
        completionCounts.set(year, (completionCounts.get(year) ?? 0) + 1);
      }
    }
    if (completionCounts.size > 0) {
      groups.push({
        label: "Ano em que zerou",
        options: Array.from(completionCounts.entries())
          .sort((a, b) => b[0] - a[0])
          .map(([year, count]) => ({
            value: `completed:${year}`,
            label: `Zerado em ${year}`,
            count,
          })),
      });
    }
  }

  const recent2020s = entries.filter((e) => e.releaseYear >= 2020).length;
  const decade2010s = entries.filter(
    (e) => e.releaseYear >= 2010 && e.releaseYear <= 2019
  ).length;
  const classics = entries.filter(
    (e) => e.releaseYear > 0 && e.releaseYear < 2010
  ).length;
  const active30d = entries.filter((e) =>
    isWithinLastDays(e.lastSessionDate, 30, nowMs)
  ).length;
  const noSessions = entries.filter((e) => e.sessionCount === 0).length;

  const periodOptions: FilterOptionItem[] = [
    {
      value: "recent-2020s",
      label: "Recentes (2020+)",
      count: recent2020s,
    },
    {
      value: "decade-2010s",
      label: "Anos 2010 (2010–2019)",
      count: decade2010s,
    },
    {
      value: "classics",
      label: "Clássicos (antes de 2010)",
      count: classics,
    },
  ];

  groups.push({
    label: "Época de lançamento",
    options: periodOptions,
  });

  const releaseYearCounts = new Map<number, number>();
  for (const entry of entries) {
    if (entry.releaseYear > 0) {
      releaseYearCounts.set(
        entry.releaseYear,
        (releaseYearCounts.get(entry.releaseYear) ?? 0) + 1
      );
    }
  }

  if (releaseYearCounts.size > 0) {
    groups.push({
      label: "Ano exato",
      options: Array.from(releaseYearCounts.entries())
        .sort((a, b) => b[0] - a[0])
        .slice(0, 12)
        .map(([year, count]) => ({
          value: `release:${year}`,
          label: String(year),
          count,
        })),
    });
  }

  groups.push({
    label: "Atividade recente",
    options: [
      {
        value: "active-30d",
        label: "Jogado nos últimos 30 dias",
        count: active30d,
      },
      {
        value: "no-sessions",
        label: "Sem sessões registradas",
        count: noSessions,
      },
    ],
  });

  return groups;
}

const STYLE_LABELS: { value: ShelfGameTypeFilterValue; label: string }[] = [
  { value: "style:rpg", label: "RPG & Narrativa" },
  { value: "style:action-adventure", label: "Ação & Aventura" },
  { value: "style:platform-metroidvania", label: "Plataforma & Metroidvania" },
  { value: "style:indie", label: "Jogos Indie" },
  { value: "style:strategy", label: "Estratégia & Turnos" },
  { value: "style:horror-survival", label: "Terror & Sobrevivência" },
];

export function extractGameTypeGroups(
  entries: ShelfEntryDto[]
): FilterOptionGroup[] {
  const groups: FilterOptionGroup[] = [];

  const styleOptions = STYLE_LABELS.map((item) => ({
    value: item.value,
    label: item.label,
    count: entries.filter((e) => classifyGameStyles(e).includes(item.value))
      .length,
  })).filter((opt) => opt.count > 0);

  if (styleOptions.length > 0) {
    groups.push({
      label: "Estilo de jogo",
      options: styleOptions,
    });
  }

  const shortCount = entries.filter(
    (e) => classifyCampaignDuration(e) === "duration:short"
  ).length;
  const mediumCount = entries.filter(
    (e) => classifyCampaignDuration(e) === "duration:medium"
  ).length;
  const longCount = entries.filter(
    (e) => classifyCampaignDuration(e) === "duration:long"
  ).length;

  groups.push({
    label: "Porte da campanha",
    options: [
      {
        value: "duration:short",
        label: "Campanha curta",
        hint: "até 10h",
        count: shortCount,
      },
      {
        value: "duration:medium",
        label: "Campanha média",
        hint: "10h – 30h",
        count: mediumCount,
      },
      {
        value: "duration:long",
        label: "Campanha longa",
        hint: "30h+",
        count: longCount,
      },
    ],
  });

  const platformCounts = new Map<string, number>();
  for (const entry of entries) {
    for (const canonical of getEntryFilterPlatforms(entry)) {
      platformCounts.set(canonical, (platformCounts.get(canonical) ?? 0) + 1);
    }
  }

  if (platformCounts.size > 0) {
    groups.push({
      label: "Plataforma",
      options: Array.from(platformCounts.entries())
        .sort((a, b) => compareCanonicalPlatforms(a[0], b[0]))
        .map(([platform, count]) => ({
          value: `platform:${platform}`,
          label: platform,
          count,
        })),
    });
  }

  return groups;
}

export const SHELF_SORT_OPTIONS: FilterOptionItem[] = [
  { value: "recent", label: "Atividade recente", hint: "Última sessão" },
  { value: "most-played", label: "Mais tempo jogado", hint: "Maior duração" },
  { value: "release-desc", label: "Lançamento (mais novo)" },
  { value: "release-asc", label: "Lançamento (mais antigo)" },
  { value: "title-asc", label: "Ordem alfabética (A–Z)" },
  { value: "shortest-ttb", label: "Mais rápido de zerar", hint: "Menor duração" },
];

export function filterAndSortShelfEntries(
  entries: ShelfEntryDto[],
  filters: ShelfFilterState,
  nowMs: number = Date.now()
): ShelfEntryDto[] {
  const cleanQuery = normalizeText(filters.query);

  const filtered = entries.filter((entry) => {
    if (cleanQuery.length > 0) {
      const haystack = normalizeText(
        [
          entry.title,
          entry.developer ?? "",
          entry.playedPlatform ?? "",
          entry.platform,
          ...(entry.platforms ?? []),
          ...entry.genres,
          ...(entry.themes ?? []),
          entry.lastCheckpointNote ?? entry.lastNote ?? "",
        ].join(" ")
      );
      if (!haystack.includes(cleanQuery)) {
        return false;
      }
    }

    if (filters.platform !== "all") {
      const selectedLower = filters.platform.trim().toLowerCase();
      const targetCanonical =
        normalizeCanonicalPlatform(filters.platform)?.toLowerCase() ??
        selectedLower;
      const hasPlatform =
        entry.runs && entry.runs.length > 0
          ? entry.runs.some((r) => {
              const runLower = r.platform.trim().toLowerCase();
              const runCanonical =
                normalizeCanonicalPlatform(r.platform)?.toLowerCase() ?? runLower;
              return runLower === selectedLower || runCanonical === targetCanonical;
            })
          : getEntryFilterPlatforms(entry).some(
              (p) => p.toLowerCase() === selectedLower || p.toLowerCase() === targetCanonical
            );
      if (!hasPlatform) return false;
    }

    if (filters.genre !== "all") {
      const target = normalizeText(filters.genre);
      const hasGenre = entry.genres.some((g) => normalizeText(g) === target);
      if (!hasGenre) return false;
    }

    if (filters.theme !== "all") {
      const target = normalizeText(filters.theme);
      const hasTheme = (entry.themes ?? []).some(
        (t) => normalizeText(t) === target
      );
      if (!hasTheme) return false;
    }

    if (filters.developer !== "all") {
      const target = normalizeText(filters.developer);
      if (normalizeText(entry.developer ?? "") !== target) return false;
    }

    if (filters.dateFilter !== "all") {
      const df = filters.dateFilter;
      if (df === "recent-2020s" && entry.releaseYear < 2020) return false;
      if (
        df === "decade-2010s" &&
        (entry.releaseYear < 2010 || entry.releaseYear > 2019)
      ) {
        return false;
      }
      if (df === "classics" && (entry.releaseYear <= 0 || entry.releaseYear >= 2010)) {
        return false;
      }
      if (df === "active-30d" && !isWithinLastDays(entry.lastSessionDate, 30, nowMs)) {
        return false;
      }
      if (df === "no-sessions" && entry.sessionCount > 0) {
        return false;
      }
      if (df.startsWith("release:")) {
        const year = Number(df.slice("release:".length));
        if (entry.releaseYear !== year) return false;
      }
      if (df.startsWith("completed:")) {
        const year = Number(df.slice("completed:".length));
        if (getEntryCompletionYear(entry) !== year) return false;
      }
    }

    if (filters.gameType !== "all") {
      const gt = filters.gameType;
      if (gt.startsWith("duration:")) {
        if (classifyCampaignDuration(entry) !== gt) return false;
      } else if (gt.startsWith("style:")) {
        if (!classifyGameStyles(entry).includes(gt)) return false;
      } else if (gt.startsWith("platform:")) {
        const rawTarget = gt.slice("platform:".length);
        const targetPlatform =
          normalizeCanonicalPlatform(rawTarget) ?? normalizeText(rawTarget);
        if (!getEntryFilterPlatforms(entry).includes(targetPlatform)) {
          return false;
        }
      }
    }

    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    switch (filters.sortBy) {
      case "most-played":
        return b.totalMinutes - a.totalMinutes || a.title.localeCompare(b.title, "pt-BR");
      case "release-desc":
        return (b.releaseYear || 0) - (a.releaseYear || 0) || a.title.localeCompare(b.title, "pt-BR");
      case "release-asc": {
        const ya = a.releaseYear > 0 ? a.releaseYear : 9999;
        const yb = b.releaseYear > 0 ? b.releaseYear : 9999;
        return ya - yb || a.title.localeCompare(b.title, "pt-BR");
      }
      case "title-asc":
        return a.title.localeCompare(b.title, "pt-BR");
      case "shortest-ttb": {
        const ta = getEntryTimeToBeatMinutes(a) ?? Number.MAX_SAFE_INTEGER;
        const tb = getEntryTimeToBeatMinutes(b) ?? Number.MAX_SAFE_INTEGER;
        return ta - tb || a.title.localeCompare(b.title, "pt-BR");
      }
      case "recent":
      default: {
        const da = a.lastSessionDate ? Date.parse(a.lastSessionDate) : 0;
        const db = b.lastSessionDate ? Date.parse(b.lastSessionDate) : 0;
        if (db !== da) return db - da;
        return b.totalMinutes - a.totalMinutes;
      }
    }
  });

  return sorted;
}

export function getDateFilterLabel(value: ShelfDateFilterValue): string {
  if (value === "all") return "Data";
  if (value === "recent-2020s") return "2020+";
  if (value === "decade-2010s") return "Anos 2010";
  if (value === "classics") return "Clássicos";
  if (value === "active-30d") return "Últimos 30d";
  if (value === "no-sessions") return "Sem sessões";
  if (value.startsWith("release:")) return `Ano ${value.slice("release:".length)}`;
  if (value.startsWith("completed:")) return `Zerado ${value.slice("completed:".length)}`;
  return "Data";
}

export function getGameTypeFilterLabel(value: ShelfGameTypeFilterValue): string {
  if (value === "all") return "Tipo de jogo";
  if (value === "duration:short") return "Curto (≤10h)";
  if (value === "duration:medium") return "Médio (10–30h)";
  if (value === "duration:long") return "Longo (30h+)";
  if (value.startsWith("platform:")) return value.slice("platform:".length);
  const found = STYLE_LABELS.find((s) => s.value === value);
  return found ? found.label : "Tipo de jogo";
}

export function getSortLabel(value: ShelfSortOption): string {
  return (
    SHELF_SORT_OPTIONS.find((opt) => opt.value === value)?.label ??
    "Atividade recente"
  );
}
