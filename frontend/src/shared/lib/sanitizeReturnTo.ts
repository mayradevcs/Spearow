export function sanitizeReturnTo(
  url?: string | null,
  fallback = "/"
): string {
  const candidate = (url ?? "").trim();
  // O parser de URL ignora tab e quebra de linha e trata "\" como "/".
  if (/^\/(?![\/\\])[^\x00-\x1f\\]*$/.test(candidate)) {
    return candidate;
  }
  return fallback;
}
