import { SectionTitle } from "./SectionTitle";
import { useMemo, type ReactNode } from "react";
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
import { ProfileActivityCalendar } from "./ProfileActivityCalendar";
import { buildTelemetryStats } from "../lib/telemetryStats";

function formatMetricCount(count: number): string {
  return String(count).padStart(2, "0");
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
  const { days28: activityCells, last7 } =
    useMemo(
      () =>
        showActivityHeatmap && analytics
          ? buildDailyActivityMap(analytics, shelf)
          : { days28: [], last7: [] },
      [analytics, shelf, showActivityHeatmap]
    );

  const {
    playedThisWeekCount,
    pausedCount,
    replayedCompletedCount,
    topGenres,
    topPlatforms,
    totalSessions,
    effectivePlayingCount,
    effectiveWantToPlayCount,
    effectiveCompletedCount,
    favoriteGenre,
    mostReplayedDisplay,
    platformsCount,
  } = buildTelemetryStats({
    shelf,
    analytics,
    telemetrySummary,
    last7,
    playingCount,
    wantToPlayCount,
    completedCount,
  });

  const wrapKpiCard = (to: string, children: ReactNode) => {
    const baseClass = "block min-w-0 text-left";
    if (isOwner) {
      return (
        <Link
          to={to}
          className={`${baseClass} transition-[filter] hover:brightness-125`}
        >
          {children}
        </Link>
      );
    }
    return <div className={baseClass}>{children}</div>;
  };

  const renderCount = (value: number) =>
    isShelfLoading ? (
      <span
        aria-hidden="true"
        className="inline-block h-7 w-10 animate-pulse rounded bg-white/[0.06] align-middle"
      />
    ) : (
      formatMetricCount(value)
    );

  const renderDistribution = (
    heading: string,
    items: DistributionItemDto[],
    barClass: string,
    formatName: (name: string) => string
  ) => (
    <div className="min-w-0 space-y-2">
      <p className="text-xs text-slate-400">{heading}</p>
      {items.length === 0 ? (
        <p className="text-[0.6875rem] text-slate-400">Sem dados ainda</p>
      ) : (
        items.map((item) => (
          <div key={item.name} className="flex items-center gap-2 text-[0.6875rem]">
            <span title={item.name} className="w-24 shrink-0 truncate text-[#F8FAFC]">
              {formatName(item.name)}
            </span>
            <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-white/[0.04]">
              <div
                className={`h-full rounded-full ${barClass}`}
                style={{ width: `${Math.max(6, Math.min(100, item.sharePct))}%` }}
              />
            </div>
            <span
              title={`${item.gameCount} ${item.gameCount === 1 ? "jogo" : "jogos"}`}
              className="w-8 shrink-0 text-right font-hud-mono text-slate-400"
            >
              {item.sharePct}%
            </span>
          </div>
        ))
      )}
    </div>
  );

  return (
    <section data-testid="bento-telemetry" className="space-y-4">
      <SectionTitle titulo="Telemetria" total={`${totalSessions} ${totalSessions === 1 ? "sessão registrada" : "sessões registradas"}`} />

      <div
        className={`grid grid-cols-1 gap-8 ${
          showActivityHeatmap ? "xl:grid-cols-[minmax(0,1fr)_260px] 2xl:grid-cols-[minmax(0,1fr)_280px] min-[106rem]:grid-cols-[minmax(0,1fr)_340px]" : ""
        }`}
      >
        <div className="flex min-w-0 flex-col justify-between gap-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {wrapKpiCard(
              "/estante/jogando-agora",
              <>
                <p className="text-[0.6875rem] text-slate-400">Jogando</p>
                <p className="font-hud-mono text-2xl font-medium text-[#F8FAFC]">
                  {renderCount(effectivePlayingCount)}
                </p>
                <p className="truncate text-[0.6875rem] text-slate-400">
                  {playedThisWeekCount}{" "}
                  {playedThisWeekCount === 1 ? "jogado" : "jogados"} essa semana
                </p>
              </>
            )}

            {wrapKpiCard(
              "/estante/quero-jogar",
              <>
                <p className="text-[0.6875rem] text-slate-400">Quero Jogar</p>
                <p className="font-hud-mono text-2xl font-medium text-[#F8FAFC]">
                  {renderCount(effectiveWantToPlayCount)}
                </p>
                <p className="truncate text-[0.6875rem] text-slate-400">
                  {pausedCount} {pausedCount === 1 ? "pausado" : "pausados"}
                </p>
              </>
            )}

            {wrapKpiCard(
              "/estante?status=zerado",
              <>
                <p className="text-[0.6875rem] text-slate-400">Zerados</p>
                <p className="font-hud-mono text-2xl font-medium text-[#F8FAFC]">
                  {renderCount(effectiveCompletedCount)}
                </p>
                <p className="truncate text-[0.6875rem] text-slate-400">
                  {replayedCompletedCount}{" "}
                  {replayedCompletedCount === 1 ? "zerado" : "zerados"} mais de
                  uma vez
                </p>
              </>
            )}
          </div>

          <div
            data-testid="telemetry-featured-metrics"
            className="grid grid-cols-1 gap-3 sm:grid-cols-3"
          >
            <div className="min-w-0">
              <p className="text-[0.6875rem] text-slate-400">Gênero favorito</p>
              <p
                title={favoriteGenre?.name}
                className="truncate text-2xl font-medium text-[#F8FAFC]"
              >
                {favoriteGenre?.name ?? "—"}
              </p>
              <p className="truncate text-[0.6875rem] text-slate-400">
                {favoriteGenre
                  ? `${favoriteGenre.sharePct}% · ${favoriteGenre.gameCount} ${
                      favoriteGenre.gameCount === 1 ? "jogo" : "jogos"
                    }`
                  : "Sem gêneros registrados"}
              </p>
            </div>

            <div className="min-w-0">
              <p className="text-[0.6875rem] text-slate-400">Mais replays</p>
              <p
                title={mostReplayedDisplay?.name}
                className="truncate text-2xl font-medium text-[#F8FAFC]"
              >
                {mostReplayedDisplay?.name ?? "—"}
              </p>
              <p className="truncate text-[0.6875rem] text-slate-400">
                {mostReplayedDisplay
                  ? `${mostReplayedDisplay.campaignsCount} campanhas jogadas`
                  : "Nenhum replay registrado"}
              </p>
            </div>

            <div className="min-w-0">
              <p className="text-[0.6875rem] text-slate-400">Plataformas jogadas</p>
              <p className="font-hud-mono text-2xl font-medium text-[#F8FAFC]">
                {formatMetricCount(platformsCount)}
              </p>
              <p className="truncate text-[0.6875rem] text-slate-400">
                Sistemas diferentes
              </p>
            </div>
          </div>

          <div
            data-testid="telemetry-genre-platform"
            className="grid min-w-0 grid-cols-1 gap-6 sm:grid-cols-2"
          >
            {renderDistribution(
              "Gêneros",
              topGenres,
              "bg-[#8B5CF6]/60",
              (name) => name
            )}
            {renderDistribution(
              "Plataformas",
              topPlatforms,
              "bg-[#8B5CF6]/60",
              abbreviatePlatform
            )}
          </div>
        </div>

        {showActivityHeatmap && <ProfileActivityCalendar days={activityCells} />}
      </div>
    </section>
  );
}
