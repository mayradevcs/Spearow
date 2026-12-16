import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Activity,
  BarChart3,
  BookmarkCheck,
  Clock,
  Flame,
  History,
  Layers,
  Trophy,
} from "lucide-react";
import type {
  AnalyticsDto,
  DistributionItemDto,
  PlayerProgressionSummary,
  ShelfEntryDto,
} from "../../../shared/api/types";
import {
  abbreviatePlatform,
  formatDurationCompact,
  formatRelativeDate,
  formatShortChartDate,
} from "../../../shared/lib/formatters";

export interface HomeTelemetryHubProps {
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  progression: PlayerProgressionSummary;
  onOpenCampaignDrawer: (entry: ShelfEntryDto) => void;
}

type HubTab = "ritmo" | "dna" | "diario";

interface DayPoint {
  date: string;
  label: string;
  minutes: number;
  games: string[];
}

function resolveBaseDate(todayDate?: string): Date {
  const iso =
    todayDate && /^\d{4}-\d{2}-\d{2}$/.test(todayDate)
      ? todayDate
      : new Date().toISOString().slice(0, 10);
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!));
}

export function buildDailyActivityMap(
  analytics: AnalyticsDto,
  shelf: ShelfEntryDto[]
): {
  days28: DayPoint[];
  last7: DayPoint[];
  streakDays: number;
  activeDays28: number;
} {
  const minutesByDate = new Map<string, number>();
  const gamesByDate = new Map<string, Set<string>>();

  const addGame = (date: string, title: string) => {
    if (!date || !title) return;
    let set = gamesByDate.get(date);
    if (!set) {
      set = new Set<string>();
      gamesByDate.set(date, set);
    }
    set.add(title);
  };

  for (const bar of analytics.sessionRhythm) {
    const key = bar.date.slice(0, 10);
    minutesByDate.set(key, Math.max(minutesByDate.get(key) ?? 0, bar.totalMinutes));
  }

  if (analytics.todaySummary.date && analytics.todaySummary.totalMinutes > 0) {
    const key = analytics.todaySummary.date.slice(0, 10);
    minutesByDate.set(
      key,
      Math.max(minutesByDate.get(key) ?? 0, analytics.todaySummary.totalMinutes)
    );
    analytics.todaySummary.gameTitles.forEach((t) => addGame(key, t));
  }

  if (
    analytics.yesterdaySummary.date &&
    analytics.yesterdaySummary.totalMinutes > 0
  ) {
    const key = analytics.yesterdaySummary.date.slice(0, 10);
    minutesByDate.set(
      key,
      Math.max(
        minutesByDate.get(key) ?? 0,
        analytics.yesterdaySummary.totalMinutes
      )
    );
    analytics.yesterdaySummary.gameTitles.forEach((t) => addGame(key, t));
  }

  for (const session of analytics.recentSessions) {
    const key = session.sessionDate.slice(0, 10);
    if (session.minutesPlayed && session.minutesPlayed > 0) {
      minutesByDate.set(
        key,
        Math.max(minutesByDate.get(key) ?? 0, session.minutesPlayed)
      );
    }
    addGame(key, session.gameTitle);
  }

  for (const entry of shelf) {
    for (const log of entry.logs) {
      const key = log.sessionDate.slice(0, 10);
      if (log.minutesPlayed && log.minutesPlayed > 0) {
        minutesByDate.set(
          key,
          Math.max(minutesByDate.get(key) ?? 0, log.minutesPlayed)
        );
      }
      addGame(key, entry.title);
    }
  }

  const endUtc = resolveBaseDate(analytics.todayDate);
  const todayIso = endUtc.toISOString().slice(0, 10);
  const days28: DayPoint[] = [];

  for (let offset = 27; offset >= 0; offset -= 1) {
    const dt = new Date(endUtc);
    dt.setUTCDate(dt.getUTCDate() - offset);
    const iso = dt.toISOString().slice(0, 10);
    days28.push({
      date: iso,
      label: formatShortChartDate(iso, todayIso),
      minutes: minutesByDate.get(iso) ?? 0,
      games: Array.from(gamesByDate.get(iso) ?? []),
    });
  }

  const last7 = days28.slice(-7);
  const activeDays28 = days28.filter((d) => d.minutes > 0).length;

  // Streak ending today or yesterday
  let streakDays = 0;
  const startOffset = days28[days28.length - 1]?.minutes ? 0 : 1;
  for (let i = days28.length - 1 - startOffset; i >= 0; i -= 1) {
    if ((days28[i]?.minutes ?? 0) > 0) {
      streakDays += 1;
    } else {
      break;
    }
  }

  return { days28, last7, streakDays, activeDays28 };
}

function getHeatColor(minutes: number): string {
  if (minutes <= 0) return "bg-white/[0.05] border-white/[0.06]";
  if (minutes < 60) return "bg-[#38BDF8]/35 border-[#38BDF8]/50";
  if (minutes < 120) return "bg-[#8B5CF6]/55 border-[#8B5CF6]/70";
  return "bg-[#10B981]/80 border-[#10B981]";
}

function buildFallbackDistribution(
  shelf: ShelfEntryDto[],
  kind: "genre" | "platform"
): DistributionItemDto[] {
  const counts = new Map<string, { gameCount: number; totalMinutes: number }>();
  for (const entry of shelf) {
    const keys =
      kind === "genre"
        ? entry.genres.length > 0
          ? [entry.genres[0]!]
          : []
        : [abbreviatePlatform(entry.platform)];
    for (const key of keys) {
      const current = counts.get(key) ?? { gameCount: 0, totalMinutes: 0 };
      counts.set(key, {
        gameCount: current.gameCount + 1,
        totalMinutes: current.totalMinutes + entry.totalMinutes,
      });
    }
  }
  const totalGames = Array.from(counts.values()).reduce(
    (sum, item) => sum + item.gameCount,
    0
  );
  if (totalGames === 0) return [];
  return Array.from(counts.entries())
    .map(([name, val]) => ({
      name,
      gameCount: val.gameCount,
      totalMinutes: val.totalMinutes,
      sharePct: Math.round((val.gameCount / totalGames) * 100),
    }))
    .sort((a, b) => b.totalMinutes - a.totalMinutes || b.gameCount - a.gameCount);
}

const GENRE_BAR_COLORS = [
  "from-[#38BDF8] to-[#0EA5E9]",
  "from-[#8B5CF6] to-[#A855F7]",
  "from-[#10B981] to-[#34D399]",
  "from-[#F59E0B] to-[#FBBF24]",
];

export function HomeTelemetryHub({
  shelf,
  analytics,
  progression,
  onOpenCampaignDrawer,
}: HomeTelemetryHubProps) {
  const [activeTab, setActiveTab] = useState<HubTab>("ritmo");
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null);

  const { days28, last7, streakDays, activeDays28 } = useMemo(
    () => buildDailyActivityMap(analytics, shelf),
    [analytics, shelf]
  );

  const maxMinutes7 = useMemo(
    () => Math.max(60, ...last7.map((d) => d.minutes)),
    [last7]
  );

  const weekTotalMinutes = useMemo(
    () => last7.reduce((sum, day) => sum + day.minutes, 0),
    [last7]
  );

  const inspectedDay = useMemo(() => {
    if (selectedDayIso) {
      return days28.find((d) => d.date === selectedDayIso) ?? null;
    }
    return (
      [...last7].reverse().find((d) => d.minutes > 0) ??
      last7[last7.length - 1] ??
      null
    );
  }, [days28, last7, selectedDayIso]);

  const genres = useMemo(
    () =>
      analytics.genreDistribution.length > 0
        ? analytics.genreDistribution.slice(0, 4)
        : buildFallbackDistribution(shelf, "genre").slice(0, 4),
    [analytics.genreDistribution, shelf]
  );

  const platforms = useMemo(
    () =>
      analytics.platformDistribution.length > 0
        ? analytics.platformDistribution.slice(0, 3)
        : buildFallbackDistribution(shelf, "platform").slice(0, 3),
    [analytics.platformDistribution, shelf]
  );

  const recentFeed = useMemo(() => {
    if (analytics.recentSessions.length > 0) {
      return analytics.recentSessions.slice(0, 4).map((session) => {
        const matched = shelf.find(
          (entry) =>
            entry.id === session.shelfEntryId ||
            entry.title === session.gameTitle
        );
        return {
          id: session.id,
          gameTitle: session.gameTitle,
          platform: session.platform,
          minutesPlayed: session.minutesPlayed ?? 0,
          note: session.note,
          sessionDate: session.sessionDate,
          coverUrl: matched?.coverUrl ?? null,
          entry: matched ?? null,
        };
      });
    }

    const fallbackLogs: Array<{
      id: string;
      gameTitle: string;
      platform: string;
      minutesPlayed: number;
      note: string | null;
      sessionDate: string;
      coverUrl: string | null;
      entry: ShelfEntryDto;
    }> = [];

    for (const entry of shelf) {
      for (const log of entry.logs) {
        fallbackLogs.push({
          id: log.id,
          gameTitle: entry.title,
          platform: entry.platform,
          minutesPlayed: log.minutesPlayed ?? 0,
          note: log.note,
          sessionDate: log.sessionDate,
          coverUrl: entry.coverUrl || null,
          entry,
        });
      }
    }

    return fallbackLogs
      .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate))
      .slice(0, 4);
  }, [analytics.recentSessions, shelf]);

  const completedCount = shelf.filter((s) => s.status === "finalizados").length;
  const computedCompletionRate =
    analytics.completionRatePct > 0
      ? Math.round(analytics.completionRatePct)
      : shelf.length > 0
        ? Math.round((completedCount / shelf.length) * 100)
        : 0;

  const tabs: Array<{ id: HubTab; label: string; icon: typeof Activity }> = [
    { id: "ritmo", label: "Ritmo", icon: Activity },
    { id: "dna", label: "DNA Gamer", icon: BarChart3 },
    { id: "diario", label: "Diário", icon: History },
  ];

  return (
    <section
      data-testid="home-telemetry-hub"
      className="space-y-4 flex flex-col h-full"
    >
      {/* Header + Animated Tab Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="font-hud-mono text-[10px] uppercase tracking-widest text-[#38BDF8]">
            [ CENTRAL TÁTICA // TELEMETRIA ]
          </p>
          <h2 className="font-pixel mt-0.5 text-2xl font-bold text-zinc-100">
            Pulso da Jornada
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="Visualizações da central tática"
          className="inline-flex items-center rounded-sm border border-white/[0.08] bg-[#06070A] p-0.5"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`relative font-hud-mono inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                  isActive ? "text-white" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="home-telemetry-tab"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-sm border border-[#38BDF8]/45 bg-[#38BDF8]/15"
                  />
                )}
                <Icon className="relative z-10 h-3 w-3 text-[#38BDF8]" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Panel Content */}
      <div className="hud-panel flex-1 rounded-sm p-5 flex flex-col justify-between gap-4">
        {activeTab === "ritmo" && (
          <motion.div
            key="tab-ritmo"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="flex flex-1 flex-col justify-between gap-4"
          >
              {/* 7-Day Interactive Bar Chart */}
              <div className="space-y-3">
                <div className="flex items-center justify-between font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
                  <span>Últimos 7 dias</span>
                  <span className="text-[#38BDF8] font-semibold tabular-nums">
                    {weekTotalMinutes > 0
                      ? `${formatDurationCompact(weekTotalMinutes)} na semana`
                      : "Sem registros na semana"}
                  </span>
                </div>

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

                {/* Live Day Readout */}
                <div
                  data-testid="home-rhythm-readout"
                  className="flex items-center justify-between gap-2 rounded-sm border border-white/[0.07] bg-[#06070A]/70 px-3 py-2 font-hud-mono text-[11px]"
                >
                  <div className="min-w-0">
                    <span className="text-zinc-400">
                      {inspectedDay ? inspectedDay.label : "Resumo"}:{" "}
                    </span>
                    <span className="font-semibold text-zinc-100">
                      {inspectedDay && inspectedDay.minutes > 0
                        ? formatDurationCompact(inspectedDay.minutes)
                        : "Sem sessões"}
                    </span>
                    {inspectedDay && inspectedDay.games.length > 0 && (
                      <span className="ml-2 truncate text-[10px] text-[#7DD3FC]">
                        • {inspectedDay.games.slice(0, 2).join(", ")}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-[10px] text-zinc-500">
                    Interativo
                  </span>
                </div>
              </div>

              {/* Compact 28-day Consistency Heatmap */}
              <div className="space-y-2 border-t border-white/[0.08] pt-3.5">
                <div className="flex items-center justify-between font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Flame className="h-3 w-3 text-[#F59E0B]" />
                    <span>
                      Constância 28d •{" "}
                      <strong className="text-zinc-200">{activeDays28}</strong>{" "}
                      {activeDays28 === 1 ? "dia" : "dias"}
                    </span>
                  </span>
                  <span className="text-[#FCD34D]">
                    Streak: {streakDays}d
                  </span>
                </div>

                <div className="grid grid-cols-14 gap-1">
                  {days28.map((day) => {
                    const isSelected = inspectedDay?.date === day.date;
                    return (
                      <button
                        key={day.date}
                        type="button"
                        onMouseEnter={() => setSelectedDayIso(day.date)}
                        onClick={() => setSelectedDayIso(day.date)}
                        aria-label={`Atividade ${day.date}: ${
                          day.minutes > 0
                            ? formatDurationCompact(day.minutes)
                            : "0m"
                        }`}
                        title={`${day.label}: ${
                          day.minutes > 0
                            ? formatDurationCompact(day.minutes)
                            : "Sem sessões"
                        }`}
                        className={`h-3.5 rounded-[2px] border transition-transform hover:scale-125 focus:outline-none ${getHeatColor(
                          day.minutes
                        )} ${isSelected ? "ring-1 ring-white scale-110" : ""}`}
                      />
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "dna" && (
            <motion.div
              key="tab-dna"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="flex flex-1 flex-col justify-between gap-4"
            >
              {/* Top Genres Bars */}
              <div className="space-y-2.5">
                <p className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
                  Gêneros em destaque
                </p>
                {genres.length === 0 ? (
                  <p className="text-xs text-zinc-400">
                    Adicione jogos à estante para mapear seu DNA gamer.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {genres.map((item, idx) => (
                      <div key={item.name} className="space-y-1">
                        <div className="flex items-center justify-between font-hud-mono text-[11px]">
                          <span className="truncate font-medium text-zinc-200">
                            {item.name}
                          </span>
                          <span className="shrink-0 text-zinc-400 tabular-nums">
                            {item.totalMinutes > 0
                              ? `${formatDurationCompact(item.totalMinutes)} • `
                              : ""}
                            <strong className="text-zinc-100">
                              {item.sharePct}%
                            </strong>
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.07]">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{
                              width: `${Math.max(8, Math.min(100, item.sharePct))}%`,
                            }}
                            transition={{
                              duration: 0.55,
                              delay: idx * 0.06,
                              ease: "easeOut",
                            }}
                            className={`h-full rounded-full bg-gradient-to-r ${
                              GENRE_BAR_COLORS[idx % GENRE_BAR_COLORS.length]
                            }`}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Platforms + Summary KPIs */}
              <div className="grid grid-cols-2 gap-2.5 border-t border-white/[0.08] pt-3.5">
                <div className="rounded-sm border border-white/[0.07] bg-[#06070A]/75 p-2.5">
                  <p className="font-hud-mono flex items-center gap-1 text-[9px] uppercase tracking-wider text-zinc-400">
                    <Layers className="h-3 w-3 text-[#38BDF8]" />
                    <span>Plataformas</span>
                  </p>
                  <p className="font-hud-mono mt-1 truncate text-xs font-semibold text-zinc-100">
                    {platforms.length > 0
                      ? platforms
                          .map((p) => abbreviatePlatform(p.name))
                          .join(" • ")
                      : "—"}
                  </p>
                </div>

                <div className="rounded-sm border border-white/[0.07] bg-[#06070A]/75 p-2.5">
                  <p className="font-hud-mono flex items-center gap-1 text-[9px] uppercase tracking-wider text-zinc-400">
                    <Trophy className="h-3 w-3 text-[#8B5CF6]" />
                    <span>Taxa de zeramento</span>
                  </p>
                  <p className="font-hud-mono mt-1 text-xs font-semibold text-[#D8B4FE] tabular-nums">
                    {computedCompletionRate}% • {progression.totalPlatinums}{" "}
                    {progression.totalPlatinums === 1 ? "platina" : "platinas"}
                  </p>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "diario" && (
            <motion.div
              key="tab-diario"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="flex flex-1 flex-col gap-2.5"
            >
              <p className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Últimos registros de sessão
              </p>

              {recentFeed.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-sm border border-dashed border-white/[0.1] bg-[#06070A]/50 p-5 text-center">
                  <BookmarkCheck className="h-5 w-5 text-zinc-500 mb-2" />
                  <p className="text-xs text-zinc-400">
                    Suas sessões registradas aparecerão aqui como uma linha do
                    tempo rápida.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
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
                        className="flex w-full items-start gap-2.5 rounded-sm border border-white/[0.07] bg-[#06070A]/80 p-2.5 text-left transition-colors hover:border-[#38BDF8]/40"
                      >
                        {item.coverUrl && (
                          <img
                            src={item.coverUrl}
                            alt=""
                            aria-hidden="true"
                            className="h-11 w-8 shrink-0 rounded-[2px] object-cover border border-white/10"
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
                          <p className="font-hud-mono text-[10px] text-zinc-500">
                            {abbreviatePlatform(item.platform)} •{" "}
                            {formatRelativeDate(
                              item.sessionDate.slice(0, 10),
                              analytics.todayDate
                            )}
                          </p>
                          {item.note && (
                            <p className="mt-1 line-clamp-1 text-[11px] text-zinc-300">
                              “{item.note}”
                            </p>
                          )}
                        </div>
                      </Wrapper>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}
      </div>
    </section>
  );
}
