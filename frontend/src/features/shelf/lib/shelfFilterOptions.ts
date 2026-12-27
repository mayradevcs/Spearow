import type {
  FilterOptionGroup,
  FilterOptionItem,
} from "../../../shared/ui/ShelfFilterDropdown";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { compareCanonicalPlatforms } from "../../../shared/constants/platforms";
import { normalizeText } from "../../../shared/lib/formatters";
import {
  classifyCampaignDuration,
  classifyGameStyles,
  getEntryFilterPlatforms,
} from "./shelfClassifiers";
import {
  STYLE_LABELS,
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

export function extractGameTypeGroups(
  entries: ShelfEntryDto[],
  includeDuration = true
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

  // Em Quero Jogar o porte da campanha já são as abas da lista.
  if (!includeDuration) return groups;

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
      { value: "duration:short", label: "Campanha curta", hint: "até 12h", count: shortCount },
      { value: "duration:medium", label: "Campanha média", hint: "12h – 40h", count: mediumCount },
      { value: "duration:long", label: "Campanha longa", hint: "40h+", count: longCount },
    ],
  });

  return groups;
}
