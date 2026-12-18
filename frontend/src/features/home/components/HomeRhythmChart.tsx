import { useMemo, useState } from "react";
import { motion } from "motion/react";
import type { DayPoint } from "../../../shared/lib/activityStats";
import { formatDurationCompact } from "../../../shared/lib/formatters";

export function HomeRhythmChart({ last7 }: { last7: DayPoint[] }) {
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null);

  const maxMinutes7 = useMemo(
    () => Math.max(60, ...last7.map((d) => d.minutes)),
    [last7]
  );

  const inspectedDay = useMemo(() => {
    if (selectedDayIso) {
      return last7.find((d) => d.date === selectedDayIso) ?? null;
    }
    return (
      [...last7].reverse().find((d) => d.minutes > 0) ??
      last7[last7.length - 1] ??
      null
    );
  }, [last7, selectedDayIso]);

  return (
    <div className="space-y-2.5">
      <div
        data-testid="home-rhythm-bars"
        className="grid grid-cols-7 gap-2 items-end h-28 rounded-sm border border-white/[0.06] bg-[#06070A]/80 px-3 pt-4 pb-2"
      >
        {last7.map((day, idx) => {
          const heightPct =
            day.minutes > 0
              ? Math.max(18, Math.round((day.minutes / maxMinutes7) * 100))
              : 8;
          const isSelected = inspectedDay?.date === day.date;
          return (
            <button
              key={day.date}
              type="button"
              onMouseEnter={() => setSelectedDayIso(day.date)}
              onFocus={() => setSelectedDayIso(day.date)}
              onClick={() => setSelectedDayIso(day.date)}
              aria-label={`${day.label}: ${
                day.minutes > 0
                  ? formatDurationCompact(day.minutes)
                  : "sem sessões"
              }`}
              className="group flex h-full flex-col items-center justify-end gap-1.5 focus:outline-none"
            >
              <div className="relative flex w-full flex-1 items-end justify-center">
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${heightPct}%` }}
                  transition={{
                    duration: 0.45,
                    delay: idx * 0.04,
                    ease: "easeOut",
                  }}
                  className={`w-full max-w-[26px] rounded-t-[2px] transition-all ${
                    day.minutes > 0
                      ? isSelected
                        ? "bg-gradient-to-t from-[#38BDF8] via-[#8B5CF6] to-[#10B981] shadow-[0_0_12px_rgba(56,189,248,0.5)]"
                        : "bg-gradient-to-t from-[#38BDF8]/70 to-[#8B5CF6]/80 group-hover:from-[#38BDF8] group-hover:to-[#10B981]"
                      : isSelected
                        ? "bg-white/25"
                        : "bg-white/[0.08] group-hover:bg-white/15"
                  }`}
                />
              </div>
              <span
                className={`font-hud-mono text-[9px] tabular-nums transition-colors ${
                  isSelected
                    ? "text-[#38BDF8] font-bold"
                    : "text-zinc-500 group-hover:text-zinc-300"
                }`}
              >
                {day.label.slice(0, 5)}
              </span>
            </button>
          );
        })}
      </div>

      <div
        data-testid="home-rhythm-readout"
        className="flex items-center justify-between gap-2 rounded-sm border border-white/[0.07] bg-[#06070A]/70 px-3 py-1.5 font-hud-mono text-[11px]"
      >
        <div className="min-w-0 truncate">
          <span className="text-zinc-400">
            {inspectedDay ? inspectedDay.label : "Resumo"}:{" "}
          </span>
          <span className="font-semibold text-zinc-100">
            {inspectedDay && inspectedDay.minutes > 0
              ? formatDurationCompact(inspectedDay.minutes)
              : "Sem sessões"}
          </span>
          {inspectedDay && inspectedDay.games.length > 0 && (
            <span className="ml-2 text-[10px] text-[#7DD3FC]">
              • {inspectedDay.games.slice(0, 2).join(", ")}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
