import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { RotateCcw } from "lucide-react";
import { formatDurationCompact } from "../lib/formatters";
import {
  computeRadialDialGeometry,
  DURATION_STEP_MINUTES,
  getPointerAngleDegrees,
  getShortestAngleDelta,
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
  MINUTES_PER_LAP,
  QUICK_INCREMENTS,
  RADIAL_CENTER,
  RADIAL_CIRCUMFERENCE,
  RADIAL_QUARTER_TICKS,
  RADIAL_RADIUS,
  RADIAL_SVG_SIZE,
  snapDurationMinutes,
} from "../lib/sessionDuration";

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
  const gradId = useId();

  const activePointerIdRef = useRef<number | null>(null);
  const lastAngleRef = useRef<number>(0);
  const rawMinutesRef = useRef<number>(clampedValue);

  useEffect(() => {
    if (!isDragging) {
      rawMinutesRef.current = clampedValue;
    }
  }, [clampedValue, isDragging]);

  const { completedLaps, knobX, knobY, strokeDashoffset } =
    computeRadialDialGeometry(clampedValue);

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    e.preventDefault();
    activePointerIdRef.current = e.pointerId;
    lastAngleRef.current = getPointerAngleDegrees(e.clientX, e.clientY, e.currentTarget);
    rawMinutesRef.current = clampedValue;
    setIsDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (disabled || activePointerIdRef.current !== e.pointerId) return;

    const nextAngle = getPointerAngleDegrees(e.clientX, e.clientY, e.currentTarget);
    const deltaDeg = getShortestAngleDelta(lastAngleRef.current, nextAngle);
    lastAngleRef.current = nextAngle;

    const deltaMinutes = (deltaDeg / 360) * MINUTES_PER_LAP;
    const nextRaw = Math.min(
      MAX_DURATION_MINUTES,
      Math.max(MIN_DURATION_MINUTES, rawMinutesRef.current + deltaMinutes)
    );
    rawMinutesRef.current = nextRaw;

    const snapped = snapDurationMinutes(nextRaw);
    if (snapped !== clampedValue) onChange(snapped);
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

  const addMinutes = (delta: number) =>
    !disabled && onChange(snapDurationMinutes(clampedValue + delta));

  return (
    <div className="flex select-none flex-col items-center gap-4">
      <div className="relative flex items-center justify-center">
        <svg
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label="Seletor radial de duração da sessão"
          aria-valuemin={MIN_DURATION_MINUTES}
          aria-valuemax={MAX_DURATION_MINUTES}
          aria-valuenow={clampedValue}
          aria-valuetext={formatDurationCompact(clampedValue)}
          viewBox={`0 0 ${RADIAL_SVG_SIZE} ${RADIAL_SVG_SIZE}`}
          data-testid="radial-duration-svg"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={handleKeyDown}
          className="h-56 w-56 touch-none cursor-grab rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/70 active:cursor-grabbing"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#8B5CF6" />
            </linearGradient>
          </defs>

          {completedLaps > 0 && (
            <circle
              cx={RADIAL_CENTER}
              cy={RADIAL_CENTER}
              r={RADIAL_RADIUS + 11}
              fill="none"
              stroke="rgba(56, 189, 248, 0.32)"
              strokeWidth={2}
              strokeDasharray="4 4"
            />
          )}

          <circle
            cx={RADIAL_CENTER}
            cy={RADIAL_CENTER}
            r={RADIAL_RADIUS}
            fill="rgba(11, 15, 23, 0.9)"
            stroke="rgba(255, 255, 255, 0.08)"
            strokeWidth={14}
          />

          {RADIAL_QUARTER_TICKS.map((mark) => (
            <line
              key={mark.label}
              x1={mark.x1}
              y1={mark.y1}
              x2={mark.x2}
              y2={mark.y2}
              stroke="rgba(56, 189, 248, 0.35)"
              strokeWidth={2}
              strokeLinecap="round"
            />
          ))}

          <circle
            cx={RADIAL_CENTER}
            cy={RADIAL_CENTER}
            r={RADIAL_RADIUS}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth={14}
            strokeLinecap="round"
            strokeDasharray={RADIAL_CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
            transform={`rotate(-90 ${RADIAL_CENTER} ${RADIAL_CENTER})`}
          />

          <g data-testid="radial-duration-knob">
            <circle cx={knobX} cy={knobY} r={12} fill="#0B0F17" stroke="#38BDF8" strokeWidth={3} />
            <circle cx={knobX} cy={knobY} r={4} fill="#F0F9FF" />
          </g>
        </svg>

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

      <div className="flex flex-wrap items-center justify-center gap-2">
        {QUICK_INCREMENTS.map((btn) => (
          <button
            key={btn.label}
            type="button"
            disabled={disabled || clampedValue >= MAX_DURATION_MINUTES}
            onClick={() => addMinutes(btn.minutes)}
            className="font-hud-mono rounded-lg border border-white/10 bg-[#161C2B] px-3 py-1.5 text-xs font-semibold text-zinc-200 tabular-nums transition-all hover:border-[#38BDF8]/50 hover:bg-[#38BDF8]/10 hover:text-[#38BDF8] active:scale-95 disabled:opacity-40"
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
          className="rounded-lg border border-white/10 bg-[#161C2B] p-1.5 text-zinc-400 transition-colors hover:border-white/25 hover:text-zinc-200 disabled:opacity-40"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
