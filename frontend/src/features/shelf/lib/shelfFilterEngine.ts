import type { ShelfEntryDto } from "../../../shared/api/types";
import { normalizeRunPlatform } from "../../../shared/constants/platforms";
import { normalizeText } from "../../../shared/lib/formatters";
import {
  classifyCampaignDuration,
  classifyGameStyles,
  getEntryFilterPlatforms,
  getEntryTimeToBeatMinutes,
} from "./shelfClassifiers";
import type { ShelfFilterState } from "./shelfFilterTypes";

function matchesEntryPlatform(entry: ShelfEntryDto, target: string): boolean {
  const selectedLower = target.trim().toLowerCase();
  const targetCanonical =
    normalizeRunPlatform(target)?.toLowerCase() ?? selectedLower;

  if (entry.runs && entry.runs.length > 0) {
    return entry.runs.some((r) => {
      const runLower = r.platform.trim().toLowerCase();
      const runCanonical =
        normalizeRunPlatform(r.platform)?.toLowerCase() ?? runLower;
      return runLower === selectedLower || runCanonical === targetCanonical;
    });
  }

  return getEntryFilterPlatforms(entry).some(
    (p) =>
      p.toLowerCase() === selectedLower || p.toLowerCase() === targetCanonical
  );
}

export function filterAndSortShelfEntries(
  entries: ShelfEntryDto[],
  filters: ShelfFilterState
): ShelfEntryDto[] {
  const cleanQuery = normalizeText(filters.query);

  const filtered = entries.filter((entry) => {
    if (cleanQuery.length > 0) {
      const haystack = normalizeText(
        [
          entry.title,
          entry.developer ?? "",
          entry.franchiseName ?? "",
          entry.playedPlatform ?? "",
          entry.platform,
          ...(entry.platforms ?? []),
          ...entry.genres,
          ...(entry.themes ?? []),
          entry.lastCheckpointNote ?? entry.lastNote ?? "",
        ].join(" ")
      );
      if (!haystack.includes(cleanQuery)) return false;
    }

    if (filters.platform !== "all" && !matchesEntryPlatform(entry, filters.platform)) {
      return false;
    }

    if (filters.genre !== "all") {
      const target = normalizeText(filters.genre);
      if (!entry.genres.some((g) => normalizeText(g) === target)) return false;
    }

    if (filters.theme !== "all") {
      const target = normalizeText(filters.theme);
      if (!(entry.themes ?? []).some((t) => normalizeText(t) === target)) {
        return false;
      }
    }

    if (filters.developer !== "all") {
      const target = normalizeText(filters.developer);
      if (normalizeText(entry.developer ?? "") !== target) return false;
    }

    if (filters.franchise !== "all") {
      if ((entry.franchiseSlug ?? "").trim().toLowerCase() !== filters.franchise.toLowerCase()) {
        return false;
      }
    }

    if (filters.gameType !== "all") {
      const gt = filters.gameType;
      if (gt.startsWith("duration:") && classifyCampaignDuration(entry) !== gt) {
        return false;
      }
      if (gt.startsWith("style:") && !classifyGameStyles(entry).includes(gt)) {
        return false;
      }
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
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
}
