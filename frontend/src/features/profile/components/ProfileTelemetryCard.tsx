import { SectionTitle } from "./SectionTitle";
import { useMemo, useState, type ReactNode } from "react";
import { useDlcMarks } from "../../../shared/dlc/dlcApi";
import { resolveCompletedRuns } from "../../../shared/lib/campaignRuns";
import { Link } from "react-router";
import type {
  AnalyticsDto,
  DistributionItemDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import {
  buildDailyActivityMap,
} from "../../../shared/lib/activityStats";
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
  isShelfLoading?: boolean;
  largura?: number;
}

export function ProfileTelemetryCard({
  shelf = [],
  analytics = null,
  playingCount = 0,
  wantToPlayCount = 0,
  completedCount = 0,
  isShelfLoading = false,
  largura = 0,
}: ProfileTelemetryCardProps) {
  const { days28: activityCells, last7 } =
    useMemo(
      () => (analytics ? buildDailyActivityMap(analytics, shelf) : { days28: [], last7: [] }),
      [analytics, shelf]
    );

  const {
    playedThisWeekCount,
    pausedCount,
    topGenres,
    totalSessions,
    effectivePlayingCount,
    replayedCompletedCount,
    effectiveCompletedCount,
  } = buildTelemetryStats({
    shelf,
    analytics,
    telemetrySummary: null,
    last7,
    playingCount,
    wantToPlayCount,
    completedCount,
  });

  const dlcMarks = useDlcMarks();
  const dlcsPlayed = new Set(dlcMarks.filter((m) => m.status !== "quero-jogar").map((m) => m.igdbId)).size;
  const firstCompleted = shelf
    .flatMap((entry) => resolveCompletedRuns(entry).map((run) => ({ title: entry.title, year: run.completedYear ?? 0 })))
    .filter((item) => item.year > 0)
    .sort((a, b) => a.year - b.year)[0];

  const renderTile = (label: string, value: ReactNode, detail: string) => (
    <div className="min-w-0">
      <p className="text-[0.6875rem] text-slate-400">{label}</p>
      <p className="truncate font-hud-mono text-2xl font-medium text-[#F8FAFC]">{value}</p>
      <p className="truncate text-[0.6875rem] text-slate-400">{detail}</p>
    </div>
  );

  const minutos28 = activityCells.reduce((total, dia) => total + dia.minutes, 0);
  const porDia = analytics?.sessionsByWeekday ?? [0, 0, 0, 0, 0, 0, 0];
  const registros = porDia.reduce((a, b) => a + b, 0);
  const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

  const [aba, setAba] = useState<"Gêneros" | "Franquias" | "Dias">("Gêneros");
  const fatia = (name: string, total: number, todos: number) => ({ name, gameCount: total, totalMinutes: 0, sharePct: todos ? Math.round((total / todos) * 100) : 0 });
  const jogados = shelf.filter((e) => e.status !== "quero-jogar");
  const porFranquia = new Map<string, number>();
  for (const e of jogados) if (e.franchiseName) porFranquia.set(e.franchiseName, (porFranquia.get(e.franchiseName) ?? 0) + 1);
  const franquias = [...porFranquia].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 4).map(([nome, total]) => fatia(nome, total, jogados.length));
  const dias = [1, 2, 3, 4, 5, 6, 0].sort((a, b) => porDia[b]! - porDia[a]!).slice(0, 4).map((i) => fatia(DIAS[i]!, porDia[i]!, registros));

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
    unidade = ["jogo", "jogos"]
  ) => (
    <div className="min-w-0 space-y-2">
      {heading && <p className="text-xs text-slate-400">{heading}</p>}
      {items.length === 0 ? (
        <p className="text-[0.6875rem] text-slate-400">Sem dados ainda</p>
      ) : (
        items.map((item) => (
          <div key={item.name} className="flex items-center gap-2 text-[0.6875rem]">
            <span title={item.name} className="w-24 shrink-0 truncate text-[#F8FAFC]">
              {item.name}
            </span>
            <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-white/[0.04]">
              <div
                className={`h-full rounded-full ${barClass}`}
                style={{ width: `${item.sharePct && Math.max(6, Math.min(100, item.sharePct))}%` }}
              />
            </div>
            <span
              title={`${item.gameCount} ${unidade[item.gameCount === 1 ? 0 : 1]}`}
              className="w-8 shrink-0 text-right font-hud-mono text-slate-400"
            >
              {item.sharePct}%
            </span>
          </div>
        ))
      )}
    </div>
  );

  const media = largura >= 640 && largura < 1040;

  return (
    <section data-testid="bento-telemetry" className="space-y-4">
      <SectionTitle titulo="Telemetria" total={`${totalSessions} ${totalSessions === 1 ? "sessão registrada" : "sessões registradas"}`} />

      <div
        className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_260px] 2xl:grid-cols-[minmax(0,1fr)_280px] min-[106rem]:grid-cols-[minmax(0,1fr)_340px]"
        style={media ? { gridTemplateColumns: "minmax(0, 1fr) 320px" } : undefined}
      >
        <div className={media ? "contents" : "flex min-w-0 flex-col justify-between gap-6"}>
          <div data-testid="telemetry-featured-metrics" className="grid" style={{ gridTemplateColumns: media ? "repeat(2, minmax(0, 1fr))" : "repeat(auto-fill, minmax(max(9.5rem, calc(25% - 0.75rem)), 1fr))", gap: "1rem 0.75rem" }}>
            <Link to="/estante/jogando-agora" className="block min-w-0 text-left transition-[filter] hover:brightness-125">
                <p className="text-[0.6875rem] text-slate-400">Jogando</p>
                <p className="font-hud-mono text-2xl font-medium text-[#F8FAFC]">
                  {renderCount(effectivePlayingCount)}
                </p>
                <p className="text-[0.6875rem] text-slate-400">
                  {playedThisWeekCount}{" "}
                  {playedThisWeekCount === 1 ? "jogado" : "jogados"} essa semana
                </p>
            </Link>

            {renderTile("Pausados", renderCount(pausedCount), "esperando a volta")}
            {renderTile("Cadastrados", renderCount(shelf.length), "na estante")}
            {renderTile("Zerados", renderCount(effectiveCompletedCount), `${replayedCompletedCount} mais de uma vez`)}
            {renderTile("DLCs jogadas", renderCount(dlcsPlayed), "expansões")}

            {renderTile("Primeiro zerado", firstCompleted?.year ?? "—", firstCompleted?.title ?? "Nenhum ainda")}
            {renderTile("Nesses 28 dias", `${Math.round(minutos28 / 60)}h`, "jogadas")}
            {renderTile("Sessão média", analytics?.averageMinutesPerSession ? `${analytics.averageMinutesPerSession}min` : "—", "por vez")}
          </div>

          <div data-testid="telemetry-genre-platform" className="min-w-0 space-y-3" style={media ? { gridColumn: "1 / -1", gridRow: 2 } : undefined}>
            <div role="group" aria-label="Ver por" className="linha-some flex gap-5">
              {(["Gêneros", "Franquias", "Dias"] as const).map((nome) => (
                <button
                  key={nome}
                  type="button"
                  aria-pressed={aba === nome}
                  onClick={() => setAba(nome)}
                  className={`cursor-pointer border-b-2 pb-1.5 text-xs font-semibold transition-colors ${aba === nome ? "border-[#8B5CF6] text-zinc-100" : "border-transparent text-zinc-500 hover:text-zinc-200"}`}
                >
                  {nome === "Dias" ? "Dias da semana" : nome}
                </button>
              ))}
            </div>
            <div style={{ minHeight: "5.5rem" }}>
              {aba === "Gêneros" && renderDistribution("", topGenres, "bg-[#8B5CF6]/60")}
              {aba === "Franquias" && renderDistribution("", franquias, "bg-[#8B5CF6]/60")}
              {aba === "Dias" && renderDistribution("", registros ? dias : [], "bg-[#8B5CF6]/60", ["registro", "registros"])}
            </div>
          </div>
        </div>

        <ProfileActivityCalendar days={activityCells} />
      </div>
    </section>
  );
}
