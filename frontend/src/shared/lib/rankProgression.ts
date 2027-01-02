import type { PlayerProgressionSummary } from "../api/types";
import { resolveRankCatalogItem } from "../constants/ranks";

export function formatXp(totalXp: number): string {
  return new Intl.NumberFormat("pt-BR").format(totalXp);
}

function clamp01(value: number): number {
  if (Number.isNaN(value) || value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function computeRankProgressRatio(
  progression: PlayerProgressionSummary
): number {
  const nextRank = progression.nextRank ?? null;
  if (!nextRank) return 1;

  const currentRank = resolveRankCatalogItem(progression.rankTier);
  const dimensions: Array<{ current: number; base: number; target: number }> = [
    {
      current: progression.totalCompletedRuns,
      base: currentRank.requiredRuns,
      target: nextRank.requiredRuns,
    },
    {
      current: progression.distinctGenres,
      base: currentRank.requiredGenres,
      target: nextRank.requiredGenres,
    },
    {
      current: progression.distinctPlatforms,
      base: currentRank.requiredPlatforms,
      target: nextRank.requiredPlatforms,
    },
    {
      current: progression.totalPlatinums,
      base: currentRank.requiredPlatinums,
      target: nextRank.requiredPlatinums,
    },
  ];

  const ratios: number[] = [];
  for (const dim of dimensions) {
    if (dim.target <= 0) continue;
    if (dim.target > dim.base) {
      ratios.push(clamp01((dim.current - dim.base) / (dim.target - dim.base)));
    } else if (dim.current < dim.target) {
      ratios.push(clamp01(dim.current / dim.target));
    }
  }

  if (ratios.length === 0) return 0;
  const avg = ratios.reduce((acc, value) => acc + value, 0) / ratios.length;
  return clamp01(avg);
}
