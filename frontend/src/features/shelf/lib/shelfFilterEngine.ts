import type { ShelfEntryDto } from "../../../shared/api/types";
import { normalizeCanonicalPlatform } from "../../../shared/constants/platforms";
import { getEntryCompletionYear } from "../../../shared/lib/campaignRuns";
import { normalizeText } from "../../../shared/lib/formatters";
import {
  classifyCampaignDuration,
  classifyGameStyles,
  getEntryFilterPlatforms,
  getEntryTimeToBeatMinutes,
  isWithinLastDays,
} from "./shelfClassifiers";
import type { ShelfFilterState } from "./shelfFilterTypes";

function matchesEntryPlatform(entry: ShelfEntryDto, target: string): boolean {
  const selectedLower = target.trim().toLowerCase();
  const targetCanonical =
    normalizeCanonicalPlatform(target)?.toLowerCase() ?? selectedLower;

  if (entry.runs && entry.runs.length > 0) {
    return entry.runs.some((r) => {
      const runLower = r.platform.trim().toLowerCase();
      const runCanonical =
        normalizeCanonicalPlatform(r.platform)?.toLowerCase() ?? runLower;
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
      if (df === "no-sessions" && entry.sessionCount > 0) return false;
      if (df.startsWith("release:")) {
        if (entry.releaseYear !== Number(df.slice("release:".length))) return false;
      }
      if (df.startsWith("completed:")) {
        if (getEntryCompletionYear(entry) !== Number(df.slice("completed:".length))) {
          return false;
        }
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
      if (
        gt.startsWith("platform:") &&
        !matchesEntryPlatform(entry, gt.slice("platform:".length))
      ) {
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
