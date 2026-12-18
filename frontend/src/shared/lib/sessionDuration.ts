import { MAX_CHECKPOINT_LENGTH } from "../constants/shelfStatus";

export { MAX_CHECKPOINT_LENGTH };

export const MIN_DURATION_MINUTES = 15;
export const MAX_DURATION_MINUTES = 1440;
export const DURATION_STEP_MINUTES = 15;
export const MINUTES_PER_LAP = 60;

export const RADIAL_SVG_SIZE = 240;
export const RADIAL_CENTER = RADIAL_SVG_SIZE / 2;
export const RADIAL_RADIUS = 88;
export const RADIAL_CIRCUMFERENCE = 2 * Math.PI * RADIAL_RADIUS;

export const QUICK_INCREMENTS: { label: string; minutes: number }[] = [
  { label: "+30m", minutes: 30 },
  { label: "+1h", minutes: 60 },
  { label: "+2h", minutes: 120 },
  { label: "+3h", minutes: 180 },
];

export const RADIAL_QUARTER_TICKS = [
  { label: "60m", deg: 0 },
  { label: "15m", deg: 90 },
  { label: "30m", deg: 180 },
  { label: "45m", deg: 270 },
].map((mark) => {
  const rad = ((mark.deg - 90) * Math.PI) / 180;
  return {
    ...mark,
    x1: RADIAL_CENTER + (RADIAL_RADIUS - 14) * Math.cos(rad),
    y1: RADIAL_CENTER + (RADIAL_RADIUS - 14) * Math.sin(rad),
    x2: RADIAL_CENTER + (RADIAL_RADIUS - 20) * Math.cos(rad),
    y2: RADIAL_CENTER + (RADIAL_RADIUS - 20) * Math.sin(rad),
  };
});

export function snapDurationMinutes(minutes: number): number {
  const snapped =
    Math.round(minutes / DURATION_STEP_MINUTES) * DURATION_STEP_MINUTES;
  return Math.min(MAX_DURATION_MINUTES, Math.max(MIN_DURATION_MINUTES, snapped));
}

export function getPointerAngleDegrees(
  clientX: number,
  clientY: number,
  svgElement: SVGSVGElement
): number {
  const rect = svgElement.getBoundingClientRect();
  const hasLayout = rect.width > 0 && rect.height > 0;
  const cx = hasLayout ? rect.left + rect.width / 2 : RADIAL_CENTER;
  const cy = hasLayout ? rect.top + rect.height / 2 : RADIAL_CENTER;

  const dx = clientX - cx;
  const dy = clientY - cy;
  return ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
}

export function getShortestAngleDelta(fromDeg: number, toDeg: number): number {
  return ((toDeg - fromDeg + 540) % 360) - 180;
}

export function computeRadialDialGeometry(clampedValue: number) {
  const completedLaps = Math.floor(clampedValue / MINUTES_PER_LAP);
  const currentLapMinutes = clampedValue % MINUTES_PER_LAP;
  const isFullLapBoundary =
    clampedValue >= MINUTES_PER_LAP && currentLapMinutes === 0;
  const dialFraction = isFullLapBoundary
    ? 1
    : currentLapMinutes / MINUTES_PER_LAP;

  const angleRad = ((dialFraction * 360 - 90) * Math.PI) / 180;
  const knobX = RADIAL_CENTER + RADIAL_RADIUS * Math.cos(angleRad);
  const knobY = RADIAL_CENTER + RADIAL_RADIUS * Math.sin(angleRad);
  const strokeDashoffset = RADIAL_CIRCUMFERENCE * (1 - dialFraction);

  return {
    completedLaps,
    dialFraction,
    knobX,
    knobY,
    strokeDashoffset,
  };
}
