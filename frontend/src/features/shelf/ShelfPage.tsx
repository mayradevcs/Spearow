import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { AnalyticsDto, ShelfEntryDto, ShelfStatusSlug } from "../../shared/api/types";
import { formatDurationCompact, formatHoursDecimal } from "../../shared/utils/formatters";
import { ShelfEntryCard } from "../../shared/ui/ShelfEntryCard";

export interface ShelfPageProps {
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  onRegisterSession: (
    entryId: string,
    payload: { percentageReached: number; minutesPlayed: number | null; note: string | null }
  ) => Promise<void>;
  onCompleteGame: (
    entryId: string,
    payload: {
      completedMainStory: boolean;
      completed100Percent: boolean;
      completionYear: number | null;
    }
  ) => Promise<void>;
  onMoveStatus: (entryId: string, status: Exclude<ShelfStatusSlug, "finalizados">) => Promise<void>;
}

const TABS: { slug: ShelfStatusSlug; label: string }[] = [
  { slug: "jogando-agora", label: "Jogando" },
  { slug: "quero-jogar", label: "Quero Jogar" },
  { slug: "finalizados", label: "Finalizados" },
  { slug: "abandonados", label: "Abandonados" },
];

export function ShelfPage({
  shelf,
  analytics,
  onRegisterSession,
  onCompleteGame,
  onMoveStatus,
}: ShelfPageProps) {
  const { statusSlug = "jogando-agora" } = useParams<{ statusSlug: ShelfStatusSlug }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const isAnalyticsMode = searchParams.get("modo") === "analytics";
  const modeSuffix = isAnalyticsMode ? "?modo=analytics" : "";
  const activeTab = TABS.some((t) => t.slug === statusSlug)
    ? (statusSlug as ShelfStatusSlug)
    : "jogando-agora";

  const entries = shelf.filter((e) => e.status === activeTab);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <nav aria-label="Abas da estante" className="flex flex-wrap gap-2">
          {TABS.map((tab) => {
            const count = analytics.countsByStatus[tab.slug] ?? 0;
            const selected = tab.slug === activeTab;
            return (
              <Link
                key={tab.slug}
                to={`/estante/${tab.slug}${modeSuffix}`}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                  selected
                    ? "bg-violet-600/20 border-violet-500/40 text-violet-200"
                    : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {tab.label} ({count})
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 rounded-lg bg-zinc-900 p-1 border border-zinc-800 text-xs">
          <button
            type="button"
            onClick={() => setSearchParams({})}
            className={`px-3 py-1 rounded-md font-medium ${
              !isAnalyticsMode ? "bg-violet-600 text-white" : "text-zinc-400"
            }`}
          >
            Lista
          </button>
          <button
            type="button"
            onClick={() => setSearchParams({ modo: "analytics" })}
            className={`px-3 py-1 rounded-md font-medium ${
              isAnalyticsMode ? "bg-violet-600 text-white" : "text-zinc-400"
            }`}
          >
            Analytics
          </button>
        </div>
      </div>

      {/* Painel Analytics Compacto (sempre visível) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
          <p className="text-xs text-zinc-400">Horas totais</p>
          <p className="text-xl font-bold text-zinc-100 mt-1">
            {formatHoursDecimal(analytics.totalMinutes)}
          </p>
          <p className="text-[11px] text-zinc-400 mt-1">
            {analytics.totalSessions} sessões • média{" "}
            {formatDurationCompact(analytics.averageMinutesPerSession)}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
          <p className="text-xs text-zinc-400">Progresso ativo</p>
          <p className="text-xl font-bold text-violet-300 mt-1">
            {analytics.activeAverageProgressPct}%
          </p>
          <p className="text-[11px] text-zinc-400 mt-1">Média em Jogando</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
          <p className="text-xs text-zinc-400">Taxa de conclusão</p>
          <p className="text-xl font-bold text-emerald-300 mt-1">
            {analytics.completionRatePct}%
          </p>
          <p className="text-[11px] text-zinc-400 mt-1">
            {analytics.countsByStatus.finalizados} de {analytics.totalGames} campanhas
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
          <p className="text-xs text-zinc-400">Gênero dominante</p>
          <p className="text-xl font-bold text-fuchsia-300 mt-1">
            {analytics.dominantGenre ?? "—"}
          </p>
          <p className="text-[11px] text-zinc-400 mt-1">Baseado no tempo jogado</p>
        </div>
      </section>

      {/* Painel Analytics Expandido (?modo=analytics) */}
      {isAnalyticsMode && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-2">
            <h2 className="text-sm font-semibold text-zinc-200">Média por gênero</h2>
            {analytics.genreDistribution.map((g) => (
              <div key={g.name} className="space-y-1 text-xs">
                <div className="flex justify-between text-zinc-300">
                  <span>{g.name}</span>
                  <span>{g.sharePct}%</span>
                </div>
                <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                  <div className="h-full bg-violet-500" style={{ width: `${g.sharePct}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-3">
            <h2 className="text-sm font-semibold text-zinc-200">Ritmo de sessões</h2>
            <div className="flex items-end gap-3 h-28 pt-2">
              {analytics.sessionRhythm.map((bar) => (
                <div key={bar.date} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                  <div
                    className="w-full max-w-8 rounded-t bg-fuchsia-500/80"
                    style={{ height: `${bar.heightPct}%` }}
                    title={`${formatDurationCompact(bar.totalMinutes)}`}
                  />
                  <span className="text-[10px] text-zinc-400">{bar.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-2">
            <h2 className="text-sm font-semibold text-zinc-200">Equilíbrio da estante</h2>
            <div className="h-4 rounded-full overflow-hidden flex bg-zinc-800">
              {TABS.map((tab) => {
                const count = analytics.countsByStatus[tab.slug] ?? 0;
                const widthPct =
                  analytics.totalGames > 0 ? (count * 100) / analytics.totalGames : 0;
                const color =
                  tab.slug === "jogando-agora"
                    ? "bg-violet-500"
                    : tab.slug === "quero-jogar"
                      ? "bg-indigo-500"
                      : tab.slug === "finalizados"
                        ? "bg-emerald-500"
                        : "bg-zinc-600";
                return <div key={tab.slug} className={color} style={{ width: `${widthPct}%` }} />;
              })}
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-2">
            <h2 className="text-sm font-semibold text-zinc-200">Plataformas</h2>
            <ul className="space-y-1.5 text-xs text-zinc-300">
              {analytics.platformDistribution.map((p) => (
                <li key={p.name} className="flex justify-between">
                  <span>{p.name}</span>
                  <span className="text-zinc-400">
                    {p.gameCount} jogos • {formatHoursDecimal(p.totalMinutes)} ({p.sharePct}%)
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Lista de Jogos da Aba */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {entries.map((entry) => (
          <ShelfEntryCard
            key={entry.id}
            entry={entry}
            todayDate={analytics.todayDate}
            onRegisterSession={onRegisterSession}
            onCompleteGame={async (id, payload) => {
              await onCompleteGame(id, payload);
              navigate("/estante/finalizados");
            }}
            onMoveStatus={async (id, nextStatus) => {
              await onMoveStatus(id, nextStatus);
              if (activeTab === "quero-jogar" && nextStatus === "jogando-agora") {
                navigate("/estante/jogando-agora");
              }
            }}
          />
        ))}
      </section>
    </div>
  );
}
