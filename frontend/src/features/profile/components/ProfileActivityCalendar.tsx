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
  if (minutes <= 0) return "bg-white/[0.03] text-slate-400";
  if (minutes < 60) return "bg-[#8B5CF6]/20 text-[#F8FAFC]";
  if (minutes < 120) return "bg-[#8B5CF6]/40 text-[#F8FAFC]";
  return "bg-[#8B5CF6]/70 text-[#F8FAFC]";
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
    <div className="w-full max-w-[320px] space-y-2 xl:flex xl:max-w-none xl:flex-col">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs font-semibold text-[#F8FAFC]">Últimos 28 dias</p>
        <p className="font-hud-mono text-[11px] text-slate-400">
          {formatDayMonth(firstDate)} – {formatDayMonth(lastDate)}{" "}
          {lastDate.getUTCFullYear()}
        </p>
      </div>

      <div
        aria-hidden="true"
        className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500"
      >
        {WEEKDAY_INITIALS.map((initial, index) => (
          <span key={index}>{initial}</span>
        ))}
      </div>

      <div data-testid="activity-matrix" className="grid grid-cols-7 gap-1 xl:flex-1 xl:auto-rows-fr">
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
              className={`font-hud-mono aspect-[5/4] rounded-[3px] xl:aspect-auto text-[11px] transition-[filter] hover:brightness-125 focus:outline-none focus-visible:ring-1 focus-visible:ring-white ${getDayColor(
                day.minutes
              )} ${day === last ? "ring-1 ring-white/50" : ""}`}
            >
              {date.getUTCDate()}
            </button>
          );
        })}

        {upcomingDays.map((date) => (
          <span
            key={date.toISOString()}
            aria-hidden="true"
            className="font-hud-mono flex aspect-[5/4] xl:aspect-auto items-center justify-center text-[11px] text-slate-500"
          >
            {date.getUTCDate()}
          </span>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 text-xs">
        <p
          data-testid="activity-matrix-readout"
          className="min-w-0 truncate text-slate-400"
        >
          {inspected
            ? `${formatDayMonth(toUtcDate(inspected.date))} · ${describeDay(inspected)}`
            : `${activeDaysCount} ${
                activeDaysCount === 1 ? "dia ativo" : "dias ativos"
              }`}
        </p>
        <ul className="flex shrink-0 items-center gap-2 text-[11px] text-slate-400">
          {LEGEND.map(({ label, minutes }) => (
            <li key={label} className="flex items-center gap-1">
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 rounded-[2px] ${getDayColor(minutes)}`}
              />
              {label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
