import { useMemo, useState } from "react";
import { Link } from "react-router";
import type {
  AnalyticsDto,
  DistributionItemDto,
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
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  playingCount: number;
  wantToPlayCount: number;
  completedCount: number;
}

export function ProfileTelemetryCard({
  shelf,
  analytics,
  playingCount,
  wantToPlayCount,
  completedCount,
}: ProfileTelemetryCardProps) {
  const [inspectedDate, setInspectedDate] = useState<string | null>(null);

  const { days28: activityCells, activeDays28: activeDaysCount } = useMemo(
    () => buildDailyActivityMap(analytics, shelf),
    [analytics, shelf]
  );

  const inspectedCell = useMemo(
    () => activityCells.find((cell) => cell.date === inspectedDate) ?? null,
    [activityCells, inspectedDate]
  );

  const topGenres = useMemo(() => {
    const source =
      analytics.genreDistribution.length > 0
        ? analytics.genreDistribution
        : buildFallbackDistribution(shelf, (entry) => entry.genres ?? []);
    return source.slice(0, 3);
  }, [analytics.genreDistribution, shelf]);

  const topPlatforms = useMemo(() => {
    const source =
      analytics.platformDistribution.length > 0
        ? analytics.platformDistribution
        : buildFallbackDistribution(shelf, (entry) => {
            const platform = entry.playedPlatform ?? entry.platform;
            return platform ? [platform] : [];
          });
    return source.slice(0, 3);
  }, [analytics.platformDistribution, shelf]);

  return (
    <section
      data-testid="bento-telemetry"
      className="flex flex-col justify-between gap-6"
    >
      <div className="space-y-4">
        <div className="space-y-0.5">
          <h2 className="font-hud-mono text-xs font-semibold uppercase tracking-wider text-slate-300">
            TELEMETRIA
          </h2>
          <p className="text-xs text-slate-400">
            {analytics.totalSessions}{" "}
            {analytics.totalSessions === 1 ? "sessão" : "sessões"}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <Link
            to="/estante/jogando-agora"
            className="border-l-2 border-[#10B981] pl-3 py-0.5 text-left transition-opacity hover:opacity-85"
          >
            <p className="font-hud-mono text-2xl font-bold text-[#10B981] tabular-nums leading-tight">
              {playingCount}
            </p>
            <p className="font-hud-mono mt-0.5 text-[10px] uppercase tracking-wider text-slate-300">
              Jogando
            </p>
          </Link>

          <Link
            to="/estante/quero-jogar"
            className="border-l-2 border-[#38BDF8] pl-3 py-0.5 text-left transition-opacity hover:opacity-85"
          >
            <p className="font-hud-mono text-2xl font-bold text-[#38BDF8] tabular-nums leading-tight">
              {wantToPlayCount}
            </p>
            <p className="font-hud-mono mt-0.5 text-[10px] uppercase tracking-wider text-slate-300">
              Quero Jogar
            </p>
          </Link>

          <Link
            to="/estante?status=zerado"
            className="border-l-2 border-[#8B5CF6] pl-3 py-0.5 text-left transition-opacity hover:opacity-85"
          >
            <p className="font-hud-mono text-2xl font-bold text-[#8B5CF6] tabular-nums leading-tight">
              {completedCount}
            </p>
            <p className="font-hud-mono mt-0.5 text-[10px] uppercase tracking-wider text-slate-300">
              Zerados
            </p>
          </Link>
        </div>
      </div>

      <div className="border-t border-white/[0.06] pt-4 space-y-2.5">
        <div className="flex items-center justify-between font-hud-mono text-[10px] uppercase tracking-wider text-zinc-300">
          <span>Atividade // 28 dias</span>
          <div className="flex items-center gap-1">
            <span>MENOS</span>
            <span className="h-2.5 w-2.5 rounded-[1px] border border-white/[0.06] bg-white/[0.05]" />
            <span className="h-2.5 w-2.5 rounded-[1px] border border-[#38BDF8]/45 bg-[#38BDF8]/35" />
            <span className="h-2.5 w-2.5 rounded-[1px] border border-[#8B5CF6]/70 bg-[#8B5CF6]/60" />
            <span className="h-2.5 w-2.5 rounded-[1px] border border-[#10B981] bg-[#10B981]/85" />
            <span>MAIS</span>
          </div>
        </div>

        <div data-testid="activity-matrix" className="grid grid-cols-7 gap-1.5">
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
                className={`h-4 rounded-[2px] border transition-all hover:scale-110 focus:outline-none ${getMatrixCellColor(
                  cell.minutes
                )} ${isSelected ? "ring-1 ring-white/80 scale-110" : ""}`}
              />
            );
          })}
        </div>

        <div
          data-testid="activity-matrix-readout"
          className="flex items-center justify-between pt-1.5 font-hud-mono text-[10px] text-zinc-300"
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

      <div
        data-testid="telemetry-genre-platform"
        className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-white/[0.06] pt-4"
      >
        <div className="space-y-2">
          <p className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-300">
            Gêneros
          </p>
          {topGenres.length === 0 ? (
            <p className="text-[11px] text-zinc-400">Sem dados ainda</p>
          ) : (
            <div className="space-y-2">
              {topGenres.map((item) => (
                <div key={item.name} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 font-hud-mono text-[10px]">
                    <span className="truncate text-zinc-200">{item.name}</span>
                    <span className="shrink-0 text-[#C4B5FD] tabular-nums">
                      {item.sharePct}%
                    </span>
                  </div>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.07]">
                    <div
                      className="h-full rounded-full bg-[#8B5CF6]"
                      style={{ width: `${Math.max(6, Math.min(100, item.sharePct))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <p className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-300">
            Plataformas
          </p>
          {topPlatforms.length === 0 ? (
            <p className="text-[11px] text-zinc-400">Sem dados ainda</p>
          ) : (
            <div className="space-y-2">
              {topPlatforms.map((item) => (
                <div key={item.name} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 font-hud-mono text-[10px]">
                    <span className="truncate text-zinc-200">
                      {abbreviatePlatform(item.name)}
                    </span>
                    <span className="shrink-0 text-[#7DD3FC] tabular-nums">
                      {item.sharePct}%
                    </span>
                  </div>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.07]">
                    <div
                      className="h-full rounded-full bg-[#38BDF8]"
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
