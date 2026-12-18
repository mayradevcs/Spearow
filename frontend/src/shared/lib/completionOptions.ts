export function getMinCompletionYear(
  releaseYear?: number | null,
  currentYear = new Date().getFullYear()
): number {
  const minCandidate = releaseYear && releaseYear > 0 ? releaseYear : 1970;
  return Math.min(currentYear, Math.max(1970, minCandidate));
}

export function buildCompletionYearOptions(
  releaseYear?: number | null,
  currentYear = new Date().getFullYear()
): number[] {
  const minYear = getMinCompletionYear(releaseYear, currentYear);
  const years: number[] = [];

  for (let year = currentYear; year >= minYear; year -= 1) {
    years.push(year);
  }

  return years;
}
