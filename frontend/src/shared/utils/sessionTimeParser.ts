export function parseSessionMinutes(
  hoursInput?: string | null,
  minutesInput?: string | null
): number | null {
  const normalizedHours = (hoursInput ?? "").trim().replace(",", ".");
  if (normalizedHours.length > 0) {
    const parsedHours = Number(normalizedHours);
    if (Number.isFinite(parsedHours) && parsedHours > 0) {
      const rounded = Math.round(parsedHours * 60);
      return rounded > 0 ? rounded : null;
    }
  }

  const normalizedMinutes = (minutesInput ?? "").trim().replace(",", ".");
  if (normalizedMinutes.length > 0) {
    const parsedMinutes = Number(normalizedMinutes);
    if (Number.isFinite(parsedMinutes) && parsedMinutes > 0) {
      const rounded = Math.round(parsedMinutes);
      return rounded > 0 ? rounded : null;
    }
  }

  return null;
}
