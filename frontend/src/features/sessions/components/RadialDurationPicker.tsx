import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { RotateCcw } from "lucide-react";
import { formatDurationCompact } from "../../../shared/lib/formatters";

export const MIN_DURATION_MINUTES = 15;
export const MAX_DURATION_MINUTES = 1440;
export const DURATION_STEP_MINUTES = 15;
const MINUTES_PER_LAP = 60;
const SVG_SIZE = 240;
const CENTER = SVG_SIZE / 2;
const RADIUS = 88;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const QUICK_INCREMENTS: { label: string; minutes: number }[] = [
  { label: "+30m", minutes: 30 },
  { label: "+1h", minutes: 60 },
  { label: "+2h", minutes: 120 },
  { label: "+3h", minutes: 180 },
];

export function snapDurationMinutes(minutes: number): number {
  const snapped =
    Math.round(minutes / DURATION_STEP_MINUTES) * DURATION_STEP_MINUTES;
  return Math.min(MAX_DURATION_MINUTES, Math.max(MIN_DURATION_MINUTES, snapped));
}

function getPointerAngleDegrees(
  clientX: number,
  clientY: number,
  svgElement: SVGSVGElement
): number {
  const rect = svgElement.getBoundingClientRect();
  const hasLayout = rect.width > 0 && rect.height > 0;
  const cx = hasLayout ? rect.left + rect.width / 2 : CENTER;
  const cy = hasLayout ? rect.top + rect.height / 2 : CENTER;

  const dx = clientX - cx;
  const dy = clientY - cy;
  return ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
}

function getShortestAngleDelta(fromDeg: number, toDeg: number): number {
  return ((toDeg - fromDeg + 540) % 360) - 180;
}

export interface RadialDurationPickerProps {
  value: number;
  onChange: (minutes: number) => void;
  disabled?: boolean;
}

/**
 * Seletor radial SVG para duração manual de sessão (15m a 1440m),
 * com suporte a múltiplas voltas via PointerEvents e snap de 15 minutos.
 */
export function RadialDurationPicker({
  value,
  onChange,
  disabled = false,
}: RadialDurationPickerProps) {
  const clampedValue = snapDurationMinutes(value);
  const [isDragging, setIsDragging] = useState(false);

  const activePointerIdRef = useRef<number | null>(null);
  const lastAngleRef = useRef<number>(0);
  const rawMinutesRef = useRef<number>(clampedValue);

  if (!isDragging) {
    rawMinutesRef.current = clampedValue;
  }

  const completedLaps = Math.floor(clampedValue / MINUTES_PER_LAP);
  const currentLapMinutes = clampedValue % MINUTES_PER_LAP;
  const isFullLapBoundary = clampedValue >= MINUTES_PER_LAP && currentLapMinutes === 0;
  const dialFraction = isFullLapBoundary ? 1 : currentLapMinutes / MINUTES_PER_LAP;
  const angleDeg = dialFraction * 360;

  const angleRad = ((angleDeg - 90) * Math.PI) / 180;
  const knobX = CENTER + RADIUS * Math.cos(angleRad);
  const knobY = CENTER + RADIUS * Math.sin(angleRad);
  const strokeDashoffset = CIRCUMFERENCE * (1 - dialFraction);

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    e.preventDefault();
    activePointerIdRef.current = e.pointerId;
    lastAngleRef.current = getPointerAngleDegrees(
      e.clientX,
      e.clientY,
      e.currentTarget
    );
    rawMinutesRef.current = clampedValue;
    setIsDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (disabled || activePointerIdRef.current !== e.pointerId) return;

    const nextAngle = getPointerAngleDegrees(
      e.clientX,
      e.clientY,
      e.currentTarget
    );
    const deltaDeg = getShortestAngleDelta(lastAngleRef.current, nextAngle);
    lastAngleRef.current = nextAngle;

    const deltaMinutes = (deltaDeg / 360) * MINUTES_PER_LAP;
    const nextRaw = Math.min(
      MAX_DURATION_MINUTES,
      Math.max(MIN_DURATION_MINUTES, rawMinutesRef.current + deltaMinutes)
    );
    rawMinutesRef.current = nextRaw;

    const snapped = snapDurationMinutes(nextRaw);
    if (snapped !== clampedValue) {
      onChange(snapped);
    }
  };

  const endDrag = (e: PointerEvent<SVGSVGElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if (disabled) return;
    if (e.key === "ArrowUp" || e.key === "ArrowRight") {
      e.preventDefault();
      onChange(snapDurationMinutes(clampedValue + DURATION_STEP_MINUTES));
    } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
      e.preventDefault();
      onChange(snapDurationMinutes(clampedValue - DURATION_STEP_MINUTES));
    }
  };

  const addMinutes = (delta: number) => {
    if (disabled) return;
    onChange(snapDurationMinutes(clampedValue + delta));
  };

  const quarterMarks = [
    { label: "60m", deg: 0 },
    { label: "15m", deg: 90 },
    { label: "30m", deg: 180 },
    { label: "45m", deg: 270 },
  ];

  return (
    <div className="flex flex-col items-center gap-4 select-none">
      <div className="relative flex items-center justify-center">
        <svg
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label="Seletor radial de duração da sessão"
          aria-valuemin={MIN_DURATION_MINUTES}
          aria-valuemax={MAX_DURATION_MINUTES}
          aria-valuenow={clampedValue}
          aria-valuetext={formatDurationCompact(clampedValue)}
          viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
          data-testid="radial-duration-svg"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={handleKeyDown}
          className="h-56 w-56 touch-none cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/70 rounded-full"
        >
          <defs>
            <linearGradient id="spearowRadialGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#8B5CF6" />
            </linearGradient>
          </defs>

          {/* Anel externo discreto indicando voltas acumuladas (> 1h) */}
          {completedLaps > 0 && (
            <circle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS + 11}
              fill="none"
              stroke="rgba(56, 189, 248, 0.32)"
              strokeWidth={2}
              strokeDasharray="4 4"
            />
          )}

          {/* Trilho base */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="rgba(6, 7, 10, 0.88)"
            stroke="rgba(255, 255, 255, 0.08)"
            strokeWidth={14}
          />

          {/* Marcações de 15 em 15 minutos */}
          {quarterMarks.map((mark) => {
            const rad = ((mark.deg - 90) * Math.PI) / 180;
            const x1 = CENTER + (RADIUS - 14) * Math.cos(rad);
            const y1 = CENTER + (RADIUS - 14) * Math.sin(rad);
            const x2 = CENTER + (RADIUS - 20) * Math.cos(rad);
            const y2 = CENTER + (RADIUS - 20) * Math.sin(rad);
            return (
              <line
                key={mark.label}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="rgba(56, 189, 248, 0.35)"
                strokeWidth={2}
                strokeLinecap="round"
              />
            );
          })}

          {/* Arco preenchido da volta atual */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="none"
            stroke="url(#spearowRadialGrad)"
            strokeWidth={14}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
            transform={`rotate(-90 ${CENTER} ${CENTER})`}
          />

          {/* Bolinha arrastável no perímetro */}
          <g data-testid="radial-duration-knob">
            <circle
              cx={knobX}
              cy={knobY}
              r={12}
              fill="#06070A"
              stroke="#38BDF8"
              strokeWidth={3}
            />
            <circle cx={knobX} cy={knobY} r={4} fill="#F0F9FF" />
          </g>
        </svg>

        {/* Leitura central */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-hud-mono text-[10px] font-medium uppercase tracking-widest text-zinc-400">
            Duração
          </span>
          <span
            data-testid="radial-duration-display"
            className="font-hud-mono mt-0.5 text-3xl font-bold tracking-tight text-zinc-100 tabular-nums"
          >
            {formatDurationCompact(clampedValue)}
          </span>
          <span className="font-hud-mono mt-1 text-[10px] text-[#38BDF8]/80 tabular-nums">
            {completedLaps > 0
              ? `${completedLaps} ${completedLaps === 1 ? "volta" : "voltas"} • snap 15m`
              : "snap 15m"}
          </span>
        </div>
      </div>

      {/* Atalhos rápidos */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {QUICK_INCREMENTS.map((btn) => (
          <button
            key={btn.label}
            type="button"
            disabled={disabled || clampedValue >= MAX_DURATION_MINUTES}
            onClick={() => addMinutes(btn.minutes)}
            className="font-hud-mono rounded-lg border border-white/[0.08] bg-[#06070A] px-3 py-1.5 text-xs font-semibold text-zinc-200 tabular-nums transition-all hover:border-[#38BDF8]/50 hover:bg-[#38BDF8]/10 hover:text-[#38BDF8] active:scale-95 disabled:opacity-40"
          >
            {btn.label}
          </button>
        ))}

        <button
          type="button"
          disabled={disabled || clampedValue === MIN_DURATION_MINUTES}
          onClick={() => onChange(MIN_DURATION_MINUTES)}
          aria-label="Reiniciar duração para 15m"
          title="Reiniciar para 15m"
          className="rounded-lg border border-white/[0.08] bg-[#06070A] p-1.5 text-zinc-400 transition-colors hover:border-white/25 hover:text-zinc-200 disabled:opacity-40"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
