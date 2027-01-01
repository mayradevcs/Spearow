import type { ReactNode } from "react";
import { SectionTitle } from "./SectionTitle";
import type {
  DistributionItemDto,
  PublicTelemetrySummaryDto,
} from "../../../shared/api/types";
import { abbreviatePlatform } from "../../../shared/lib/formatters";

function formatMetricCount(count: number): string {
  return String(count).padStart(2, "0");
}

export function PublicProfileTelemetryCard({ telemetrySummary }: { telemetrySummary: PublicTelemetrySummaryDto }) {
  const {
    playedThisWeekCount,
    pausedCount,
    totalSessions,
    favoriteGenre,
    mostReplayedFranchise: mostReplayedDisplay,
    platformsCount,
  } = telemetrySummary;
  const toDistribution = (items: PublicTelemetrySummaryDto["genres"]) =>
    items.map((item) => ({ name: item.name, sharePct: item.sharePct, gameCount: item.count, totalMinutes: 0 }));
  const topGenres = toDistribution(telemetrySummary.genres.slice(0, 4));
  const topPlatforms = toDistribution(telemetrySummary.platforms.slice(0, 4));

  const renderCount = (value: number) => formatMetricCount(value);
  const kpiCard = (children: ReactNode) => <div className="block min-w-0 text-left">{children}</div>;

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

      <div className="flex min-w-0 flex-col gap-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {kpiCard(
              <>
                <p className="text-[0.6875rem] text-slate-400">Jogando</p>
                <p className="font-hud-mono text-2xl font-medium text-[#F8FAFC]">
                  {renderCount(telemetrySummary.playingCount)}
                </p>
                <p className="truncate text-[0.6875rem] text-slate-400">
                  {playedThisWeekCount}{" "}
                  {playedThisWeekCount === 1 ? "jogado" : "jogados"} essa semana
                </p>
              </>
            )}

            {kpiCard(
              <>
                <p className="text-[0.6875rem] text-slate-400">Quero Jogar</p>
                <p className="font-hud-mono text-2xl font-medium text-[#F8FAFC]">
                  {renderCount(telemetrySummary.wantToPlayCount)}
                </p>
                <p className="truncate text-[0.6875rem] text-slate-400">
                  {pausedCount} {pausedCount === 1 ? "pausado" : "pausados"}
                </p>
              </>
            )}

            {kpiCard(
              <>
                <p className="text-[0.6875rem] text-slate-400">Zerados</p>
                <p className="font-hud-mono text-2xl font-medium text-[#F8FAFC]">
                  {renderCount(telemetrySummary.completedCount)}
                </p>
                <p className="truncate text-[0.6875rem] text-slate-400">
                  {telemetrySummary.replayedCount}{" "}
                  {telemetrySummary.replayedCount === 1 ? "zerado" : "zerados"} mais de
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
                  ? `${favoriteGenre.sharePct}% · ${favoriteGenre.count} ${
                      favoriteGenre.count === 1 ? "jogo" : "jogos"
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
    </section>
  );
}
