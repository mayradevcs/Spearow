import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import type {
  AnalyticsDto,
  DistributionItemDto,
  PublicTelemetrySummaryDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import {
  buildDailyActivityMap,
} from "../../../shared/lib/activityStats";
import { abbreviatePlatform } from "../../../shared/lib/formatters";

function getMatrixCellColor(minutes: number): string {
  if (minutes <= 0) return "bg-white/[0.05] border-white/[0.06]";
  if (minutes < 60) return "bg-[#38BDF8]/35 border-[#38BDF8]/45";
  if (minutes < 120) return "bg-[#8B5CF6]/60 border-[#8B5CF6]/70";
  return "bg-[#10B981]/85 border-[#10B981]";
}

function formatShortDayMonth(iso: string): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}`;
}

function formatMetricCount(count: number): string {
  return String(count).padStart(2, "0");
}

function buildFallbackDistribution(
  shelf: ShelfEntryDto[],
  extractNames: (entry: ShelfEntryDto) => string[]
): DistributionItemDto[] {
  const eligible = shelf.filter(
    (entry) => entry.status === "jogando-agora" || entry.status === "finalizados"
  );
  if (eligible.length === 0) return [];

  const map = new Map<string, { gameCount: number; totalMinutes: number }>();

  for (const entry of eligible) {
    const minutes = entry.totalMinutes ?? 0;
    const seen = new Set<string>();
    for (const raw of extractNames(entry)) {
      const name = raw.trim();
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      const prev = map.get(name) ?? { gameCount: 0, totalMinutes: 0 };
      map.set(name, {
        gameCount: prev.gameCount + 1,
        totalMinutes: prev.totalMinutes + minutes,
      });
    }
  }

  const totalCount = eligible.length;
  return Array.from(map.entries())
    .map(([name, stats]) => ({
      name,
      gameCount: stats.gameCount,
      totalMinutes: stats.totalMinutes,
      sharePct: Math.round((stats.gameCount / totalCount) * 100),
    }))
    .sort(
      (a, b) =>
        b.gameCount - a.gameCount ||
        b.totalMinutes - a.totalMinutes ||
        a.name.localeCompare(b.name)
    );
}

export interface ProfileTelemetryCardProps {
  shelf?: ShelfEntryDto[];
  analytics?: AnalyticsDto | null;
  playingCount?: number;
  wantToPlayCount?: number;
  completedCount?: number;
  telemetrySummary?: PublicTelemetrySummaryDto | null;
  isOwner?: boolean;
  showActivityHeatmap?: boolean;
  isShelfLoading?: boolean;
}

export function ProfileTelemetryCard({
  shelf = [],
  analytics = null,
  playingCount = 0,
  wantToPlayCount = 0,
  completedCount = 0,
  telemetrySummary = null,
  isOwner = true,
  showActivityHeatmap = isOwner,
  isShelfLoading = false,
}: ProfileTelemetryCardProps) {
  const [inspectedDate, setInspectedDate] = useState<string | null>(null);

  const { days28: activityCells, last7, activeDays28: activeDaysCount } =
    useMemo(
      () =>
        showActivityHeatmap && analytics
          ? buildDailyActivityMap(analytics, shelf)
          : { days28: [], last7: [], activeDays28: 0 },
      [analytics, shelf, showActivityHeatmap]
    );

  const playedThisWeekCount = useMemo(() => {
    if (telemetrySummary) return telemetrySummary.playedThisWeekCount;
    const last7DateSet = new Set(last7.map((day) => day.date));
    const playedTitles = new Set<string>();
    for (const day of last7) {
      for (const title of day.games) {
        playedTitles.add(title.toLowerCase());
      }
    }
    for (const entry of shelf) {
      if (
        entry.lastSessionDate &&
        last7DateSet.has(entry.lastSessionDate.slice(0, 10))
      ) {
        playedTitles.add(entry.title.toLowerCase());
      }
    }
    return playedTitles.size;
  }, [last7, shelf, telemetrySummary]);

  const pausedOrDroppedCount = useMemo(
    () =>
      telemetrySummary
        ? telemetrySummary.abandonedOrPausedCount
        : shelf.filter(
            (entry) =>
              entry.status === "pausados" || entry.status === "abandonados"
          ).length,
    [shelf, telemetrySummary]
  );

  const replayedCompletedCount = useMemo(
    () =>
      telemetrySummary
        ? telemetrySummary.replayedCount
        : shelf.filter((entry) => {
            const completedRuns =
              entry.runs?.filter((run) => run.status === "finalizados").length ?? 0;
            if (completedRuns > 1) return true;
            return entry.status === "finalizados" && entry.replayCount > 0;
          }).length,
    [shelf, telemetrySummary]
  );

  const inspectedCell = useMemo(
    () => activityCells.find((cell) => cell.date === inspectedDate) ?? null,
    [activityCells, inspectedDate]
  );

  const topGenres = useMemo(() => {
    if (telemetrySummary) {
      return telemetrySummary.genres.slice(0, 4).map((g) => ({
        name: g.name,
        sharePct: g.sharePct,
        gameCount: g.count,
        totalMinutes: 0,
      }));
    }
    const source =
      analytics && analytics.genreDistribution.length > 0
        ? analytics.genreDistribution
        : buildFallbackDistribution(shelf, (entry) => entry.genres ?? []);
    return source.slice(0, 4);
  }, [analytics, shelf, telemetrySummary]);

  const platformDistribution = useMemo(() => {
    if (telemetrySummary) {
      return telemetrySummary.platforms.map((p) => ({
        name: p.name,
        sharePct: p.sharePct,
        gameCount: p.count,
        totalMinutes: 0,
      }));
    }
    return analytics && analytics.platformDistribution.length > 0
      ? analytics.platformDistribution
      : buildFallbackDistribution(shelf, (entry) => {
          const platform = entry.playedPlatform ?? entry.platform;
          return platform ? [platform] : [];
        });
  }, [analytics, shelf, telemetrySummary]);
  const topPlatforms = platformDistribution.slice(0, 4);
  const mostReplayedEntry = useMemo(
    () =>
      shelf.reduce<ShelfEntryDto | null>(
        (current, entry) =>
          entry.replayCount > (current?.replayCount ?? 0) ? entry : current,
        null
      ),
    [shelf]
  );

  const totalSessions = telemetrySummary
    ? telemetrySummary.totalSessions
    : (analytics?.totalSessions ?? 0);
  const effectivePlayingCount = telemetrySummary
    ? telemetrySummary.playingCount
    : playingCount;
  const effectiveWantToPlayCount = telemetrySummary
    ? telemetrySummary.wantToPlayCount
    : wantToPlayCount;
  const effectiveCompletedCount = telemetrySummary
    ? telemetrySummary.completedCount
    : completedCount;

  const favoriteGenre = telemetrySummary
    ? telemetrySummary.favoriteGenre
      ? {
          name: telemetrySummary.favoriteGenre.name,
          sharePct: telemetrySummary.favoriteGenre.sharePct,
          gameCount: telemetrySummary.favoriteGenre.count,
        }
      : null
    : topGenres[0] ?? null;

  const mostReplayedDisplay = telemetrySummary
    ? telemetrySummary.mostReplayedFranchise
    : mostReplayedEntry
      ? {
          name: mostReplayedEntry.title,
          campaignsCount: mostReplayedEntry.replayCount + 1,
        }
      : null;

  const platformsCount = telemetrySummary
    ? telemetrySummary.platformsCount
    : platformDistribution.length;

  const wrapKpiCard = (to: string, borderClass: string, children: ReactNode) => {
    const baseClass = `border-l-2 ${borderClass} py-0.5 pl-3 text-left`;
    if (isOwner) {
      return (
        <Link
          to={to}
          className={`${baseClass} transition-opacity hover:opacity-85`}
        >
          {children}
        </Link>
      );
    }
    return <div className={baseClass}>{children}</div>;
  };

  return (
    <section
      data-testid="bento-telemetry"
      className="flex flex-col justify-between gap-6"
    >
      <div className="space-y-5">
        <div className="space-y-0.5">
          <h2 className="font-hud-mono text-xs font-semibold uppercase tracking-wider text-slate-300">
            # TELEMETRIA
          </h2>
          <p className="text-xs text-slate-400">
            {totalSessions}{" "}
            {totalSessions === 1
              ? "sessão registrada"
              : "sessões registradas"}{" "}
            <span className="font-hud-mono text-slate-500">
              // Perfil de Jogador
            </span>
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {wrapKpiCard(
            "/estante/jogando-agora",
            "border-[#10B981]",
            <>
              <p className="font-hud-mono text-[10px] uppercase tracking-wider text-slate-400">
                Jogando
              </p>
              <p className="font-hud-mono text-3xl font-bold leading-tight text-[#10B981] tabular-nums">
                {isShelfLoading ? (
                  <span
                    aria-hidden="true"
                    className="inline-block h-8 w-10 rounded bg-white/[0.06] animate-pulse align-middle"
                  />
                ) : (
                  formatMetricCount(effectivePlayingCount)
                )}
              </p>
              <p className="font-hud-mono mt-0.5 text-[11px] text-slate-400">
                {playedThisWeekCount}{" "}
                {playedThisWeekCount === 1 ? "jogado" : "jogados"} essa semana
              </p>
            </>
          )}

          {wrapKpiCard(
            "/estante/quero-jogar",
            "border-[#38BDF8]",
            <>
              <p className="font-hud-mono text-[10px] uppercase tracking-wider text-slate-400">
                Quero Jogar
              </p>
              <p className="font-hud-mono text-3xl font-bold leading-tight text-[#38BDF8] tabular-nums">
                {isShelfLoading ? (
                  <span
                    aria-hidden="true"
                    className="inline-block h-8 w-10 rounded bg-white/[0.06] animate-pulse align-middle"
                  />
                ) : (
                  formatMetricCount(effectiveWantToPlayCount)
                )}
              </p>
              <p className="font-hud-mono mt-0.5 text-[11px] text-slate-400">
                {pausedOrDroppedCount} em abandonados e pausados
              </p>
            </>
          )}

          {wrapKpiCard(
            "/estante?status=zerado",
            "border-[#8B5CF6]",
            <>
              <p className="font-hud-mono text-[10px] uppercase tracking-wider text-slate-400">
                Zerados
              </p>
              <p className="font-hud-mono text-3xl font-bold leading-tight text-[#8B5CF6] tabular-nums">
                {isShelfLoading ? (
                  <span
                    aria-hidden="true"
                    className="inline-block h-8 w-10 rounded bg-white/[0.06] animate-pulse align-middle"
                  />
                ) : (
                  formatMetricCount(effectiveCompletedCount)
                )}
              </p>
              <p className="font-hud-mono mt-0.5 text-[11px] text-slate-400">
                {replayedCompletedCount}{" "}
                {replayedCompletedCount === 1 ? "zerado" : "zerados"} mais de uma
                vez
              </p>
            </>
          )}
        </div>

        <div
          data-testid="telemetry-featured-metrics"
          className="grid grid-cols-3 gap-4 border-t border-dashed border-white/[0.12] pt-4"
        >
          <div className="h-24 min-w-0 border-l-2 border-[#8B5CF6] py-0.5 pl-3">
            <p className="font-hud-mono text-[10px] uppercase tracking-wider text-slate-400">
              Gênero favorito
            </p>
            <p className="font-hud-mono truncate text-xl font-bold uppercase leading-tight text-[#A78BFA]">
              {favoriteGenre?.name ?? "—"}
            </p>
            <p className="font-hud-mono mt-0.5 truncate text-[11px] text-slate-400">
              {favoriteGenre
                ? `${favoriteGenre.sharePct}% · ${favoriteGenre.gameCount} ${
                    favoriteGenre.gameCount === 1 ? "jogo" : "jogos"
                  }`
                : "Sem gêneros registrados"}
            </p>
          </div>

          <div className="h-24 min-w-0 border-l-2 border-[#F59E0B] py-0.5 pl-3">
            <p className="font-hud-mono text-[10px] uppercase tracking-wider text-slate-400">
              Mais replays
            </p>
            <p
              title={mostReplayedDisplay?.name}
              className="font-hud-mono truncate text-xl font-bold uppercase leading-tight text-[#FBBF24]"
            >
              {mostReplayedDisplay?.name ?? "—"}
            </p>
            <p className="font-hud-mono mt-0.5 truncate text-[11px] text-slate-400">
              {mostReplayedDisplay
                ? `${mostReplayedDisplay.campaignsCount} campanhas jogadas`
                : "Nenhum replay registrado"}
            </p>
          </div>

          <div className="h-24 min-w-0 border-l-2 border-[#38BDF8] py-0.5 pl-3">
            <p className="font-hud-mono text-[10px] uppercase tracking-wider text-slate-400">
              Plataformas jogadas
            </p>
            <p className="font-hud-mono text-3xl font-bold leading-tight text-[#38BDF8] tabular-nums">
              {formatMetricCount(platformsCount)}
            </p>
            <p className="font-hud-mono mt-0.5 text-[11px] text-slate-400">
              Sistemas diferentes
            </p>
          </div>
        </div>
      </div>

      {showActivityHeatmap && (
      <div className="space-y-3 border-t border-white/[0.06] pt-4">
        <div className="flex items-center justify-between font-hud-mono text-xs uppercase tracking-wider text-zinc-300">
          <span>Atividade // 28 dias</span>
          <div className="flex items-center gap-1.5">
            <span>MENOS</span>
            <span className="h-3 w-3 rounded-[1px] border border-white/[0.06] bg-white/[0.05]" />
            <span className="h-3 w-3 rounded-[1px] border border-[#38BDF8]/45 bg-[#38BDF8]/35" />
            <span className="h-3 w-3 rounded-[1px] border border-[#8B5CF6]/70 bg-[#8B5CF6]/60" />
            <span className="h-3 w-3 rounded-[1px] border border-[#10B981] bg-[#10B981]/85" />
            <span>MAIS</span>
          </div>
        </div>

        <div data-testid="activity-matrix" className="grid grid-cols-7 gap-1">
          {activityCells.map((cell) => {
            const isSelected = inspectedDate === cell.date;
            const hasDayActivity = cell.hasActivity || cell.minutes > 0;
            const daySummaryLabel = hasDayActivity
              ? cell.games.length > 0
                ? `${cell.games.length} ${
                    cell.games.length === 1
                      ? "jogo registrado"
                      : "jogos registrados"
                  }`
                : "com atividade"
              : "sem sessões";
            return (
              <button
                key={cell.date}
                type="button"
                aria-label={`${formatShortDayMonth(cell.date)}: ${daySummaryLabel}`}
                title={`${formatShortDayMonth(cell.date)}: ${daySummaryLabel}`}
                onMouseEnter={() => setInspectedDate(cell.date)}
                onFocus={() => setInspectedDate(cell.date)}
                onClick={() =>
                  setInspectedDate((prev) =>
                    prev === cell.date ? null : cell.date
                  )
                }
                className={`h-6 rounded-[2px] border transition-all hover:scale-105 focus:outline-none ${getMatrixCellColor(
                  cell.minutes
                )} ${isSelected ? "ring-1 ring-white/80 scale-110" : ""}`}
              />
            );
          })}
        </div>

        <div
          data-testid="activity-matrix-readout"
          className="flex items-center justify-between pt-1 font-hud-mono text-xs text-zinc-300"
        >
          {inspectedCell ? (
            <>
              <span className="text-zinc-200">
                Dia {formatShortDayMonth(inspectedCell.date)}
              </span>
              <span
                className={
                  inspectedCell.hasActivity || inspectedCell.minutes > 0
                    ? "font-semibold text-[#10B981]"
                    : "text-zinc-400"
                }
              >
                {inspectedCell.hasActivity || inspectedCell.minutes > 0
                  ? inspectedCell.games.length > 0
                    ? `${inspectedCell.games.length} ${
                        inspectedCell.games.length === 1
                          ? "jogo registrado"
                          : "jogos registrados"
                      }`
                    : "Com atividade"
                  : "Sem sessões"}
              </span>
            </>
          ) : (
            <>
              <span>
                {activeDaysCount}{" "}
                {activeDaysCount === 1 ? "dia ativo" : "dias ativos"}
              </span>
              <span className="text-zinc-400">Toque em um dia</span>
            </>
          )}
        </div>
      </div>
      )}

      <div
        data-testid="telemetry-genre-platform"
        className="grid grid-cols-1 gap-6 border-t border-white/[0.06] pt-4 sm:grid-cols-2"
      >
        <div className="space-y-3">
          <p className="font-hud-mono text-xs uppercase tracking-wider text-zinc-300">
            Gêneros
          </p>
          {topGenres.length === 0 ? (
            <p className="text-[11px] text-zinc-400">Sem dados ainda</p>
          ) : (
            <div className="space-y-2.5">
              {topGenres.map((item, index) => (
                <div key={item.name} className="space-y-1.5">
                  <div className="flex items-center gap-1.5 font-hud-mono text-[11px]">
                    <span className="w-5 shrink-0 text-zinc-500 tabular-nums">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="max-w-[38%] truncate text-zinc-200">
                      {item.name}
                    </span>
                    <span className="min-w-2 flex-1 border-b border-dashed border-white/[0.12]" />
                    <span className="shrink-0 text-[#C4B5FD] tabular-nums">
                      {item.sharePct}%
                    </span>
                    <span className="shrink-0 text-zinc-400">
                      ({item.gameCount}{" "}
                      {item.gameCount === 1 ? "jogo" : "jogos"})
                    </span>
                  </div>
                  <div className="ml-6 h-1.5 overflow-hidden rounded-[2px] bg-white/[0.07]">
                    <div
                      className="h-full rounded-[2px] bg-[#8B5CF6]"
                      style={{ width: `${Math.max(6, Math.min(100, item.sharePct))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <p className="font-hud-mono text-xs uppercase tracking-wider text-zinc-300">
            Plataformas
          </p>
          {topPlatforms.length === 0 ? (
            <p className="text-[11px] text-zinc-400">Sem dados ainda</p>
          ) : (
            <div className="space-y-2.5">
              {topPlatforms.map((item, index) => (
                <div key={item.name} className="space-y-1.5">
                  <div className="flex items-center gap-1.5 font-hud-mono text-[11px]">
                    <span className="w-5 shrink-0 text-zinc-500 tabular-nums">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="max-w-[38%] truncate text-zinc-200">
                      {abbreviatePlatform(item.name)}
                    </span>
                    <span className="min-w-2 flex-1 border-b border-dashed border-white/[0.12]" />
                    <span className="shrink-0 text-[#7DD3FC] tabular-nums">
                      {item.sharePct}%
                    </span>
                    <span className="shrink-0 text-zinc-400">
                      ({item.gameCount}{" "}
                      {item.gameCount === 1 ? "jogo" : "jogos"})
                    </span>
                  </div>
                  <div className="ml-6 h-1.5 overflow-hidden rounded-[2px] bg-white/[0.07]">
                    <div
                      className="h-full rounded-[2px] bg-[#38BDF8]"
                      style={{ width: `${Math.max(6, Math.min(100, item.sharePct))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
