import { motion } from "motion/react";
import { BookmarkCheck, CheckCircle2, Clock, Play } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { formatDurationCompact } from "../../../shared/lib/formatters";

export interface ShelfCampaignCardProps {
  entry: ShelfEntryDto;
  onOpenLogSession: (entry: ShelfEntryDto) => void;
  onCompleteGame?: (entry: ShelfEntryDto) => void;
}

export function ShelfCampaignCard({
  entry,
  onOpenLogSession,
  onCompleteGame,
}: ShelfCampaignCardProps) {
  const checkpoint = entry.lastCheckpointNote ?? entry.lastNote;
  const totalTimeLabel =
    entry.totalMinutes > 0
      ? formatDurationCompact(entry.totalMinutes)
      : "Sem sessões";

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      whileHover={{ y: -2 }}
      data-testid={`shelf-card-${entry.id}`}
      className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.07] bg-[#13161D] p-4 shadow-lg transition-colors hover:border-white/[0.14]"
    >
      {/* Ambient Cover Glow discreto no topo do card */}
      {entry.coverUrl && (
        <img
          src={entry.coverUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 left-0 h-32 w-full scale-125 object-cover blur-3xl opacity-20 transition-opacity group-hover:opacity-30"
        />
      )}

      <div className="relative flex gap-4">
        {/* Capa vertical */}
        <div className="relative aspect-[2/3] w-24 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#0B0D11] shadow-md">
          <img
            src={entry.coverUrl}
            alt={entry.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </div>

        {/* Informações e último checkpoint */}
        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2">
              <h3 className="line-clamp-2 text-base font-semibold tracking-tight text-zinc-100">
                {entry.title}
              </h3>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
              <span className="rounded-md border border-white/[0.07] bg-[#0B0D11]/80 px-2 py-0.5 font-medium text-zinc-300">
                {entry.platform}
              </span>
              {entry.releaseYear > 0 && <span>{entry.releaseYear}</span>}
              {entry.genres[0] && (
                <>
                  <span aria-hidden="true">•</span>
                  <span>{entry.genres[0]}</span>
                </>
              )}
            </div>
          </div>

          {/* Tempo acumulado sem porcentagens */}
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5 text-zinc-200 tabular-nums">
              <Clock className="h-3.5 w-3.5 text-violet-400" />
              {totalTimeLabel}
            </span>
            <span className="tabular-nums text-zinc-500">
              {entry.sessionCount}{" "}
              {entry.sessionCount === 1 ? "sessão" : "sessões"}
            </span>
          </div>
        </div>
      </div>

      {/* Último Checkpoint Registrado (LastCheckpointNote) */}
      <div className="relative mt-4 rounded-xl border border-white/[0.06] bg-[#0B0D11]/75 px-3 py-2.5">
        <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          <BookmarkCheck className="h-3 w-3 text-violet-400" />
          <span>Último checkpoint</span>
        </div>
        {checkpoint ? (
          <p className="line-clamp-2 text-xs leading-relaxed text-zinc-200">
            “{checkpoint}”
          </p>
        ) : (
          <p className="text-xs italic text-zinc-500">
            Nenhum checkpoint registrado ainda.
          </p>
        )}
      </div>

      {/* Ações */}
      <div className="relative mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onOpenLogSession(entry)}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-violet-500 active:scale-[0.98]"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          <span>Registrar sessão</span>
        </button>

        {entry.status === "jogando-agora" && onCompleteGame && (
          <button
            type="button"
            onClick={() => onCompleteGame(entry)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.07] bg-[#0B0D11] px-3 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-emerald-500/40 hover:text-emerald-200"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Zerar</span>
          </button>
        )}
      </div>
    </motion.article>
  );
}
