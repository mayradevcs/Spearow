import type { ShelfEntryDto } from "../../../shared/api/types";
import {
  compareCanonicalPlatforms,
  normalizeCanonicalPlatform,
} from "../../../shared/constants/platforms";
import { normalizeText } from "../../../shared/lib/formatters";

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

export function classifyGameStyles(entry: ShelfEntryDto): string[] {
  const joined = entry.genres.map(normalizeText);
  const styles = new Set<string>();

  for (const g of joined) {
    if (g.includes("indie")) styles.add("style:indie");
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

export function isWithinLastDays(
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
