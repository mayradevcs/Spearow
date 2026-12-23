import { useMemo, useState } from "react";
import { Bookmark, BookOpen, Gamepad2, Search } from "lucide-react";
import type { ShelfEntryDto, ShelfStatusSlug } from "../../../shared/api/types";
import {
  COMPLETED_TIER_LABEL,
  SHELF_STATUS_LABELS,
} from "../../../shared/constants/shelfStatus";
import { resolveCompletedRuns } from "../../../shared/lib/campaignRuns";
import { formatDurationCompact } from "../../../shared/lib/formatters";

const STATUS_ORDER: ShelfStatusSlug[] = [
  "jogando-agora",
  "pausados",
  "quero-jogar",
  "finalizados",
  "abandonados",
];

export interface PublicProfileShelfViewProps {
  entries: ShelfEntryDto[];
  isLoading?: boolean;
  username: string;
}

type FilterStatus = "todos" | ShelfStatusSlug;

export function PublicProfileShelfView({
  entries,
  isLoading = false,
  username,
}: PublicProfileShelfViewProps) {
  const [statusFilter, setStatusFilter] = useState<FilterStatus>("todos");
  const [query, setQuery] = useState("");

  const countsByStatus = useMemo(() => {
    const counts: Record<ShelfStatusSlug, number> = {
      "jogando-agora": 0,
      pausados: 0,
      "quero-jogar": 0,
      finalizados: 0,
      abandonados: 0,
    };
    for (const entry of entries) {
      counts[entry.status] += 1;
    }
    return counts;
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (statusFilter !== "todos" && entry.status !== statusFilter) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        entry.title.toLowerCase().includes(normalizedQuery) ||
        (entry.developer ?? "").toLowerCase().includes(normalizedQuery)
      );
    });
  }, [entries, query, statusFilter]);

  if (isLoading) {
    return (
      <div className="rounded-sm border border-white/[0.08] bg-[#111622] p-8 text-center">
        <p className="font-hud-mono text-xs uppercase tracking-wider text-zinc-400">
          Carregando estante de @{username}...
        </p>
      </div>
    );
  }

  return (
    <section data-testid="public-profile-shelf" className="space-y-4">
      <div className="flex flex-col gap-3 rounded-sm border border-white/[0.08] bg-[#111622] p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filtrar estante por status"
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            aria-pressed={statusFilter === "todos"}
            onClick={() => setStatusFilter("todos")}
            className={`font-hud-mono rounded-[2px] border px-2.5 py-1 text-[11px] tabular-nums transition-colors ${
              statusFilter === "todos"
                ? "border-[#38BDF8]/55 bg-[#38BDF8]/15 text-white"
                : "border-white/[0.08] bg-[#0B0F17] text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Todos ({entries.length})
          </button>

          {STATUS_ORDER.map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(status)}
                className={`font-hud-mono rounded-[2px] border px-2.5 py-1 text-[11px] tabular-nums transition-colors ${
                  active
                    ? "border-[#8B5CF6]/55 bg-[#8B5CF6]/15 text-white"
                    : "border-white/[0.08] bg-[#0B0F17] text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {SHELF_STATUS_LABELS[status]} ({countsByStatus[status]})
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-56">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            type="search"
            aria-label="Buscar jogo na estante"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar por título..."
            className="w-full rounded-[2px] border border-white/[0.08] bg-[#0B0F17] py-1.5 pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
          />
        </div>
      </div>

      {filteredEntries.length === 0 ? (
        <div className="rounded-sm border border-white/[0.08] bg-[#111622] p-8 text-center">
          <BookOpen className="mx-auto h-6 w-6 text-zinc-500" />
          <p className="font-mono font-hud-mono mt-2 text-xs uppercase tracking-wider text-zinc-400">
            {statusFilter === "quero-jogar" && !query.trim()
              ? "NENHUM JOGO NA FILA"
              : "Nenhum jogo encontrado nesta visualização."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
          {filteredEntries.map((entry) => (
            <PublicShelfEntryCard key={entry.id} entry={entry} />
          ))}
        </div>
      )}
    </section>
  );
}

function PublicShelfEntryCard({ entry }: { entry: ShelfEntryDto }) {
  const completedRuns =
    entry.status === "finalizados" ? resolveCompletedRuns(entry) : [];
  const visibleRuns = completedRuns.slice(0, 2);
  const hiddenRunsCount = Math.max(0, completedRuns.length - 2);
  const note = entry.lastCheckpointNote ?? entry.lastNote;
  const activePlatform = entry.playedPlatform ?? entry.platform;

  return (
    <article
      data-testid={`public-shelf-card-${entry.id}`}
      className="flex gap-3.5 rounded-sm border border-white/[0.08] bg-[#111622] p-3.5"
    >
      <div className="aspect-[3/4] w-[72px] shrink-0 overflow-hidden rounded-[2px] border border-white/10 bg-[#0B0F17]">
        {entry.coverUrl ? (
          <img
            src={entry.coverUrl}
            alt={entry.title}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-zinc-500">
            <Gamepad2 className="h-5 w-5" />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-zinc-100">
              {entry.title}
            </h3>
            <p className="font-hud-mono mt-0.5 truncate text-[11px] text-zinc-400">
              {activePlatform}
              {entry.releaseYear > 0 ? ` · ${entry.releaseYear}` : ""}
              {entry.totalMinutes > 0
                ? ` · ${formatDurationCompact(entry.totalMinutes)}`
                : ""}
            </p>
          </div>

          <span className="font-hud-mono shrink-0 rounded-[2px] border border-white/[0.1] bg-[#161C2B] px-2 py-0.5 text-[10px] uppercase tracking-wider text-zinc-300">
            {SHELF_STATUS_LABELS[entry.status]}
          </span>
        </div>

        {visibleRuns.length > 0 && (
          <div className="space-y-1">
            {visibleRuns.map((run, idx) => {
              const tierLabel =
                run.completionTier !== "None"
                  ? COMPLETED_TIER_LABEL[run.completionTier]
                  : null;
              return (
                <div
                  key={run.id}
                  className="font-hud-mono flex flex-wrap items-center gap-1.5 rounded-[2px] bg-[#0B0F17] px-2 py-1 text-[11px] text-zinc-300"
                >
                  <span className="font-semibold text-[#38BDF8]">
                    Run #{idx + 1}
                  </span>
                  <span className="text-zinc-600">·</span>
                  <span>{run.platform}</span>
                  <span className="text-zinc-600">·</span>
                  <span className="tabular-nums text-[#D8B4FE]">
                    {run.completedYear ?? "Sem ano"}
                  </span>
                  {tierLabel && (
                    <>
                      <span className="text-zinc-600">·</span>
                      <span className="text-zinc-400">{tierLabel}</span>
                    </>
                  )}
                </div>
              );
            })}
            {hiddenRunsCount > 0 && (
              <p className="font-hud-mono text-[10px] text-zinc-400">
                +{hiddenRunsCount} {hiddenRunsCount === 1 ? "run" : "runs"}{" "}
                registrada(s)
              </p>
            )}
          </div>
        )}

        {note && (
          <div className="flex items-start gap-2 rounded-[2px] border-l-2 border-l-[#8B5CF6] bg-[#161C2B] px-2.5 py-1.5">
            <Bookmark className="mt-0.5 h-3 w-3 shrink-0 text-[#8B5CF6]" />
            <p className="text-xs leading-relaxed text-zinc-300">{note}</p>
          </div>
        )}
      </div>
    </article>
  );
}
