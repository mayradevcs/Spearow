export function sanitizeReturnTo(
  url?: string | null,
  fallback = "/"
): string {
  const candidate = (url ?? "").trim();
  if (/^\/(?![\/\\])[^\x00-\x1f\\]*$/.test(candidate)) {
    return candidate;
  }
  return fallback;
}
