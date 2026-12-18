import { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import type { AnalyticsDto, ShelfEntryDto } from "../../../shared/api/types";
import {
  diffDaysFromReference,
  formatActivityRelativeDate,
  resolveShelfEntry,
} from "../../../shared/lib/activityStats";
import { formatDurationCompact } from "../../../shared/lib/formatters";

export interface ProfileRecentSessionsCardProps {
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  onGoToSessions?: () => void;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
}

export function ProfileRecentSessionsCard({
  shelf,
  analytics,
  onGoToSessions,
  onOpenCampaignDrawer,
}: ProfileRecentSessionsCardProps) {
  const recentActivity = useMemo(() => {
    const baseTodayIso =
      analytics.todayDate && /^\d{4}-\d{2}-\d{2}$/.test(analytics.todayDate)
        ? analytics.todayDate
        : new Date().toISOString().slice(0, 10);

    const sorted = [...analytics.recentSessions].sort((a, b) =>
      b.sessionDate.localeCompare(a.sessionDate)
    );

    const last14Days = sorted.filter((session) => {
      const diff = diffDaysFromReference(session.sessionDate, baseTodayIso);
      return diff >= 0 && diff <= 14;
    });

    const totalMinutes14Days = last14Days.reduce(
      (sum, session) => sum + Math.max(0, session.minutesPlayed ?? 0),
      0
    );

    return {
      baseTodayIso,
      totalMinutes14Days,
      displayed: last14Days.length === 0 ? sorted.slice(0, 3) : last14Days,
    };
  }, [analytics.recentSessions, analytics.todayDate]);

  return (
    <section
      data-testid="bento-recent-sessions"
      className="lg:col-span-12 border-t border-white/[0.06] pt-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="font-hud-mono text-xs font-semibold uppercase tracking-wider text-slate-300">
            ÚLTIMAS JOGATINAS
          </p>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-lg font-bold text-zinc-100">
              Sessões recentes
            </h2>
            <span
              data-testid="recent-sessions-two-weeks-metric"
              className="font-hud-mono text-xs font-semibold text-[#38BDF8] tabular-nums"
            >
              {recentActivity.totalMinutes14Days > 0
                ? formatDurationCompact(recentActivity.totalMinutes14Days)
                : "0h"}{" "}
              nas últimas 2 semanas
            </span>
          </div>
        </div>

        {onGoToSessions && (
          <button
            type="button"
            onClick={onGoToSessions}
            className="font-hud-mono inline-flex items-center gap-1.5 text-xs text-[#38BDF8] hover:underline transition-colors"
          >
            <span>Ver timeline completa</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {recentActivity.displayed.length === 0 ? (
        <p className="text-xs text-zinc-300">Nenhuma jogatina registrada ainda.</p>
      ) : (
        <div className="relative pl-5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-3 bottom-3 left-[7px] w-px bg-gradient-to-b from-[#38BDF8]/60 via-[#8B5CF6]/40 to-white/[0.08]"
          />

          <div className="space-y-2.5">
            {recentActivity.displayed.map((session, idx) => {
              const matchedEntry = resolveShelfEntry(
                shelf,
                session.shelfEntryId,
                session.gameTitle
              );
              const cover = matchedEntry?.coverUrl ?? null;
              const relativeLabel = formatActivityRelativeDate(
                session.sessionDate,
                recentActivity.baseTodayIso
              );
              const canOpen = Boolean(matchedEntry && onOpenCampaignDrawer);

              return (
                <div key={session.id} className="relative">
                  <span
                    aria-hidden="true"
                    className={`absolute -left-5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 rounded-full border-2 border-[#06070A] ${
                      idx === 0 ? "bg-[#38BDF8]" : "bg-[#8B5CF6]/80"
                    }`}
                  />

                  <button
                    type="button"
                    disabled={!canOpen}
                    onClick={() => {
                      if (matchedEntry && onOpenCampaignDrawer) {
                        onOpenCampaignDrawer(matchedEntry);
                      }
                    }}
                    className={`group flex w-full flex-col sm:flex-row sm:items-center gap-3.5 rounded-md px-3 py-2.5 text-left transition-colors ${
                      canOpen
                        ? "cursor-pointer hover:bg-white/[0.03]"
                        : "cursor-default"
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3.5">
                      {cover ? (
                        <img
                          src={cover}
                          alt={session.gameTitle}
                          loading="lazy"
                          className="h-16 w-12 shrink-0 rounded-sm border border-white/10 object-cover bg-[#0D1017]"
                        />
                      ) : (
                        <div className="font-hud-mono flex h-16 w-12 shrink-0 items-center justify-center rounded-sm bg-[#111622] text-xs font-semibold text-zinc-400">
                          SP
                        </div>
                      )}

                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="truncate text-sm font-semibold text-zinc-100 group-hover:text-[#38BDF8] transition-colors">
                          {session.gameTitle}
                        </h3>
                        {session.note ? (
                          <p className="text-xs leading-relaxed text-zinc-300 line-clamp-2 sm:line-clamp-none">
                            “{session.note}”
                          </p>
                        ) : (
                          <p className="text-xs italic text-zinc-400">
                            Sessão registrada sem nota de checkpoint.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="font-hud-mono flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                      <span className="rounded-sm border border-white/[0.1] bg-[#0D1017] px-2 py-0.5 text-[10px] font-semibold text-zinc-200">
                        {session.platform}
                      </span>
                      {session.minutesPlayed && session.minutesPlayed > 0 && (
                        <span className="rounded-sm border border-[#38BDF8]/40 bg-[#38BDF8]/12 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[#7DD3FC]">
                          {formatDurationCompact(session.minutesPlayed)}
                        </span>
                      )}
                      <span className="min-w-[68px] text-right text-[11px] tabular-nums text-zinc-300">
                        {relativeLabel}
                      </span>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
