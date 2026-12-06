export function sanitizeReturnTo(
  url?: string | null,
  fallback = "/"
): string {
  const candidate = (url ?? "").trim();
  if (candidate.startsWith("/") && !candidate.startsWith("//")) {
    return candidate;
  }
  return fallback;
}
