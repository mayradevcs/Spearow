import type { ShelfEntryDto } from "../../../shared/api/types";
import { compareCanonicalPlatforms } from "../../../shared/constants/platforms";
import { getEntryCompletionYear } from "../../../shared/lib/campaignRuns";
import { normalizeText } from "../../../shared/lib/formatters";
import {
  classifyCampaignDuration,
  classifyGameStyles,
  getEntryFilterPlatforms,
  isWithinLastDays,
} from "./shelfClassifiers";
import {
  STYLE_LABELS,
  type FilterOptionGroup,
  type FilterOptionItem,
} from "./shelfFilterTypes";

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
    .map(({ label, count }) => ({ value: label, label, count }));
}

export function extractGenreOptions(entries: ShelfEntryDto[]): FilterOptionItem[] {
  return extractListTagOptions(entries, (entry) => entry.genres ?? []);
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
    .map(([platform, count]) => ({ value: platform, label: platform, count }));
}

export function extractThemeOptions(entries: ShelfEntryDto[]): FilterOptionItem[] {
  return extractListTagOptions(entries, (entry) => entry.themes ?? []);
}

export function extractDeveloperOptions(entries: ShelfEntryDto[]): FilterOptionItem[] {
  return extractListTagOptions(entries, (entry) =>
    entry.developer ? [entry.developer] : []
  );
}

export function extractFranchiseOptions(entries: ShelfEntryDto[]): FilterOptionItem[] {
  const counts = new Map<string, { label: string; count: number }>();

  for (const entry of entries) {
    const slug = entry.franchiseSlug?.trim().toLowerCase();
    const name = entry.franchiseName?.trim();
    if (!slug || !name) continue;

    const existing = counts.get(slug);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(slug, { label: name, count: 1 });
    }
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1].count - a[1].count || a[1].label.localeCompare(b[1].label, "pt-BR"))
    .map(([slug, { label, count }]) => ({ value: slug, label, count }));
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

  const releaseYearCounts = new Map<number, number>();
  let recent2020s = 0;
  let decade2010s = 0;
  let classics = 0;
  let active30d = 0;
  let noSessions = 0;

  for (const e of entries) {
    if (e.releaseYear >= 2020) recent2020s += 1;
    else if (e.releaseYear >= 2010 && e.releaseYear <= 2019) decade2010s += 1;
    else if (e.releaseYear > 0 && e.releaseYear < 2010) classics += 1;

    if (e.releaseYear > 0) {
      releaseYearCounts.set(
        e.releaseYear,
        (releaseYearCounts.get(e.releaseYear) ?? 0) + 1
      );
    }
    if (isWithinLastDays(e.lastSessionDate, 30, nowMs)) active30d += 1;
    if (e.sessionCount === 0) noSessions += 1;
  }

  groups.push({
    label: "Época de lançamento",
    options: [
      { value: "recent-2020s", label: "Recentes (2020+)", count: recent2020s },
      { value: "decade-2010s", label: "Anos 2010 (2010–2019)", count: decade2010s },
      { value: "classics", label: "Clássicos (antes de 2010)", count: classics },
    ],
  });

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
      { value: "active-30d", label: "Jogado nos últimos 30 dias", count: active30d },
      { value: "no-sessions", label: "Sem sessões registradas", count: noSessions },
    ],
  });

  return groups;
}

export function extractGameTypeGroups(
  entries: ShelfEntryDto[]
): FilterOptionGroup[] {
  const groups: FilterOptionGroup[] = [];

  const styleOptions = STYLE_LABELS.map((item) => ({
    value: item.value,
    label: item.label,
    count: entries.filter((e) => classifyGameStyles(e).includes(item.value)).length,
  })).filter((opt) => opt.count > 0);

  if (styleOptions.length > 0) {
    groups.push({ label: "Estilo de jogo", options: styleOptions });
  }

  let shortCount = 0;
  let mediumCount = 0;
  let longCount = 0;
  for (const e of entries) {
    const duration = classifyCampaignDuration(e);
    if (duration === "duration:short") shortCount += 1;
    else if (duration === "duration:medium") mediumCount += 1;
    else if (duration === "duration:long") longCount += 1;
  }

  groups.push({
    label: "Porte da campanha",
    options: [
      { value: "duration:short", label: "Campanha curta", hint: "até 10h", count: shortCount },
      { value: "duration:medium", label: "Campanha média", hint: "10h – 30h", count: mediumCount },
      { value: "duration:long", label: "Campanha longa", hint: "30h+", count: longCount },
    ],
  });

  const platformOptions = extractPlatformOptions(entries);
  if (platformOptions.length > 0) {
    groups.push({
      label: "Plataforma",
      options: platformOptions.map((opt) => ({
        value: `platform:${opt.value}`,
        label: opt.label,
        count: opt.count,
      })),
    });
  }

  return groups;
}
