import { useState } from "react";
import type { DayPoint } from "../../../shared/lib/activityStats";

const WEEKDAY_INITIALS = ["D", "S", "T", "Q", "Q", "S", "S"];

const DAY_MS = 86_400_000;

const LEGEND = [
  { label: "<1h", minutes: 1 },
  { label: "1–2h", minutes: 60 },
  { label: "2h+", minutes: 120 },
];

function toUtcDate(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

function formatDayMonth(date: Date): string {
  return date
    .toLocaleDateString("pt-BR", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    })
    .replace(".", "")
    .replace(" de ", " ");
}

function getDayColor(minutes: number): string {
  if (minutes <= 0) return "border-white/[0.06] bg-white/[0.04] text-slate-400";
  if (minutes < 60) return "border-[#38BDF8]/50 bg-[#38BDF8]/30 text-white";
  if (minutes < 120) return "border-[#8B5CF6]/80 bg-[#8B5CF6]/60 text-white";
  return "border-[#10B981] bg-[#10B981]/80 text-[#04120C]";
}

function describeDay(day: DayPoint): string {
  if (!day.hasActivity) return "sem sessões";
  if (day.games.length === 0) return "com atividade";
  return `${day.games.length} ${
    day.games.length === 1 ? "jogo registrado" : "jogos registrados"
  }`;
}

/** Calendário dos últimos 28 dias, alinhado aos dias da semana reais (aritmética em UTC). */
export function ProfileActivityCalendar({ days }: { days: DayPoint[] }) {
  const [inspectedDate, setInspectedDate] = useState<string | null>(null);

  const first = days[0];
  const last = days[days.length - 1];
  if (!first || !last) return null;

  const firstDate = toUtcDate(first.date);
  const lastDate = toUtcDate(last.date);
  const leadingBlanks = firstDate.getUTCDay();
  const upcomingDays = Array.from(
    { length: 6 - lastDate.getUTCDay() },
    (_, index) => new Date(lastDate.getTime() + (index + 1) * DAY_MS)
  );
  const inspected = days.find((day) => day.date === inspectedDate) ?? null;
  const activeDaysCount = days.filter((day) => day.minutes > 0).length;

  return (
    <div className="w-full max-w-[320px] space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs font-semibold text-white">Últimos 28 dias</p>
        <p className="font-hud-mono text-[11px] text-slate-400">
          {formatDayMonth(firstDate)} – {formatDayMonth(lastDate)}{" "}
          {lastDate.getUTCFullYear()}
        </p>
      </div>

      <div
        aria-hidden="true"
        className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-500"
      >
        {WEEKDAY_INITIALS.map((initial, index) => (
          <span key={index}>{initial}</span>
        ))}
      </div>

      <div data-testid="activity-matrix" className="grid grid-cols-7 gap-1">
        {Array.from({ length: leadingBlanks }, (_, index) => (
          <span key={`blank-${index}`} aria-hidden="true" />
        ))}

        {days.map((day) => {
          const date = toUtcDate(day.date);
          const label = `${formatDayMonth(date)}: ${describeDay(day)}`;
          return (
            <button
              key={day.date}
              type="button"
              aria-label={label}
              title={label}
              onMouseEnter={() => setInspectedDate(day.date)}
              onFocus={() => setInspectedDate(day.date)}
              onClick={() => setInspectedDate(day.date)}
              className={`font-hud-mono aspect-[5/4] rounded-[2px] border text-[11px] font-semibold transition-[filter] hover:brightness-110 focus:outline-none focus-visible:ring-1 focus-visible:ring-white ${getDayColor(
                day.minutes
              )} ${day === last ? "ring-2 ring-[#38BDF8]" : ""}`}
            >
              {date.getUTCDate()}
            </button>
          );
        })}

        {upcomingDays.map((date) => (
          <span
            key={date.toISOString()}
            aria-hidden="true"
            className="font-hud-mono flex aspect-[5/4] items-center justify-center text-[11px] text-slate-600"
          >
            {date.getUTCDate()}
          </span>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 text-xs">
        <p
          data-testid="activity-matrix-readout"
          className="min-w-0 truncate text-zinc-300"
        >
          {inspected
            ? `${formatDayMonth(toUtcDate(inspected.date))} · ${describeDay(inspected)}`
            : `${activeDaysCount} ${
                activeDaysCount === 1 ? "dia ativo" : "dias ativos"
              }`}
        </p>
        <ul className="flex shrink-0 items-center gap-2 text-[10px] text-slate-400">
          {LEGEND.map(({ label, minutes }) => (
            <li key={label} className="flex items-center gap-1">
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 rounded-[2px] border ${getDayColor(minutes)}`}
              />
              {label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
