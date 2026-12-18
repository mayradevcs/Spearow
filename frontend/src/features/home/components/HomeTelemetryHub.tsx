import { useMemo } from "react";
import { Clock, Flame } from "lucide-react";
import type { AnalyticsDto, ShelfEntryDto } from "../../../shared/api/types";
import {
  buildDailyActivityMap,
  buildRecentSessionFeed,
  type DayPoint,
} from "../../../shared/lib/activityStats";
import {
  abbreviatePlatform,
  formatDurationCompact,
  formatRelativeDate,
} from "../../../shared/lib/formatters";
import { HomeRhythmChart } from "./HomeRhythmChart";

export interface HomeTelemetryHubProps {
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  last7?: DayPoint[];
  streakDays?: number;
  onOpenCampaignDrawer: (entry: ShelfEntryDto) => void;
}

export function HomeTelemetryHub({
  shelf,
  analytics,
  last7: last7Prop,
  streakDays: streakDaysProp,
  onOpenCampaignDrawer,
}: HomeTelemetryHubProps) {
  const computed = useMemo(() => {
    if (last7Prop && streakDaysProp !== undefined) {
      return { last7: last7Prop, streakDays: streakDaysProp };
    }
    return buildDailyActivityMap(analytics, shelf);
  }, [last7Prop, streakDaysProp, analytics, shelf]);

  const { last7, streakDays } = computed;

  const weekTotalMinutes = useMemo(
    () => last7.reduce((sum, day) => sum + day.minutes, 0),
    [last7]
  );

  const activeDaysCount = useMemo(
    () => last7.filter((day) => day.hasActivity).length,
    [last7]
  );

  const recentFeed = useMemo(
    () => buildRecentSessionFeed(analytics, shelf, 3),
    [analytics, shelf]
  );

  return (
    <section
      data-testid="home-telemetry-hub"
      className="space-y-4 flex flex-col h-full"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="font-hud-mono text-[10px] uppercase tracking-widest text-[#38BDF8]">
            Central Tática · Últimos 7 dias
          </p>
          <h2 className="font-sans mt-0.5 text-2xl font-bold text-zinc-100">
            Pulso da Jornada
          </h2>
        </div>

        <div className="font-hud-mono flex items-center gap-2 text-[11px] tabular-nums">
          {streakDays > 0 && (
            <span className="inline-flex items-center gap-1 rounded-sm border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2 py-0.5 text-[#FCD34D]">
              <Flame className="h-3 w-3 text-[#F59E0B]" />
              <span>{streakDays}d</span>
            </span>
          )}
          <span className="rounded-sm border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-2 py-0.5 font-semibold text-[#7DD3FC]">
            {weekTotalMinutes > 0
              ? `${formatDurationCompact(weekTotalMinutes)} na semana`
              : "0m na semana"}
          </span>
        </div>
      </div>

      <div className="flex-1 rounded-lg border border-white/10 bg-[#111622] p-5 flex flex-col justify-between gap-4">
        <div
          data-testid="home-7day-pulse"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#161C2B] px-3 py-2.5"
        >
          <div className="space-y-0.5">
            <p className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Pulso de 7 dias · por sessão
            </p>
            <p className="font-hud-mono text-[11px] font-semibold text-zinc-200 tabular-nums">
              {activeDaysCount}/7 dias com checkpoint ou conclusão
            </p>
          </div>

          <div
            className="flex items-center gap-1.5"
            aria-label={`Pulso de 7 dias: ${activeDaysCount} de 7 dias ativos`}
          >
            {last7.map((day) => {
              const titleText = day.hasActivity
                ? `${day.label}: ativo${day.games.length > 0 ? ` (${day.games.slice(0, 2).join(", ")})` : ""}`
                : `${day.label}: sem registro`;
              return (
                <div
                  key={`pulse-${day.date}`}
                  className="flex flex-col items-center gap-1"
                  title={titleText}
                >
                  <span
                    data-testid={
                      day.hasActivity
                        ? "home-7day-pulse-lit"
                        : "home-7day-pulse-dim"
                    }
                    className={`block h-4 w-4 rounded-none border-2 transition-colors ${
                      day.hasActivity
                        ? "border-[#6EE7B7] bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.55)]"
                        : "border-white/[0.14] bg-[#0D1017]"
                    }`}
                  />
                  <span className="font-hud-mono text-[8px] uppercase text-zinc-500 tabular-nums">
                    {day.label.slice(0, 2)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <HomeRhythmChart last7={last7} />

        <div className="space-y-2 border-t border-white/[0.06] pt-3">
          <p className="font-hud-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Últimos registros de sessão
          </p>

          {recentFeed.length === 0 ? (
            <p className="text-xs text-zinc-500">
              Nenhuma sessão registrada ainda.
            </p>
          ) : (
            <div className="space-y-1.5">
              {recentFeed.map((item) => {
                const Wrapper = item.entry ? "button" : "div";
                return (
                  <Wrapper
                    key={item.id}
                    {...(item.entry
                      ? {
                          type: "button" as const,
                          onClick: () =>
                            item.entry && onOpenCampaignDrawer(item.entry),
                        }
                      : {})}
                    className="flex w-full items-center gap-2.5 rounded-lg bg-[#161C2B] px-2.5 py-2 text-left transition-colors hover:bg-[#1b2234]"
                  >
                    {item.coverUrl && (
                      <img
                        src={item.coverUrl}
                        alt=""
                        aria-hidden="true"
                        className="h-10 w-7 shrink-0 rounded-[2px] object-cover border border-white/10"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-zinc-100">
                          {item.gameTitle}
                        </p>
                        <span className="font-hud-mono shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold text-[#10B981] tabular-nums">
                          <Clock className="h-2.5 w-2.5" />
                          {item.minutesPlayed > 0
                            ? formatDurationCompact(item.minutesPlayed)
                            : "—"}
                        </span>
                      </div>
                      <p className="font-hud-mono truncate text-[10px] text-zinc-500">
                        {abbreviatePlatform(item.platform)} •{" "}
                        {formatRelativeDate(
                          item.sessionDate,
                          analytics.todayDate
                        )}
                        {item.note ? ` • “${item.note}”` : ""}
                      </p>
                    </div>
                  </Wrapper>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
