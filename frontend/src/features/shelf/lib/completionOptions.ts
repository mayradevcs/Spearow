import {
  CANONICAL_PLATFORMS,
  filterCanonicalPlatforms,
  normalizeCanonicalPlatform,
} from "../../../shared/constants/platforms";

export function buildPlatformOptions(
  _officialPlatforms?: string[],
  currentPlatform?: string
): string[] {
  const currentCanonical = normalizeCanonicalPlatform(currentPlatform);
  return filterCanonicalPlatforms([
    ...CANONICAL_PLATFORMS,
    currentCanonical,
  ]);
}

export function buildCompletionYearOptions(
  releaseYear?: number | null,
  currentYear = new Date().getFullYear()
): number[] {
  const minCandidate = releaseYear && releaseYear > 0 ? releaseYear : 1970;
  const minYear = Math.min(currentYear, Math.max(1970, minCandidate));
  const years: number[] = [];

  for (let year = currentYear; year >= minYear; year -= 1) {
    years.push(year);
  }

  return years;
}
