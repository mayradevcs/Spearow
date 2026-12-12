import { motion } from "motion/react";
import {
  BookmarkCheck,
  CheckCircle2,
  Clock,
  Hourglass,
  Play,
} from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import {
  formatDurationCompact,
  formatTimeToBeat,
} from "../../../shared/lib/formatters";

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
  const avgTimeLabel =
    formatTimeToBeat(entry.timeToBeatNormallyMinutes) ??
    formatTimeToBeat(entry.timeToBeatHastilyMinutes);
  const isPlaying = entry.status === "jogando-agora";

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      whileHover={{ y: -2 }}
      data-testid={`shelf-card-${entry.id}`}
      className={`group hud-panel relative flex flex-col justify-between overflow-hidden rounded-sm p-4 shadow-lg transition-colors ${
        isPlaying
          ? "hover:border-[#10B981]/45"
          : "hover:border-[#38BDF8]/35"
      }`}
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
        <div className="relative aspect-[3/4] w-24 shrink-0 overflow-hidden rounded-sm border border-white/10 bg-[#06070A] shadow-md">
          {entry.coverUrl ? (
            <img
              src={entry.coverUrl}
              alt={entry.title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="font-pixel flex h-full w-full items-center justify-center text-[10px] text-zinc-500">
              SEM CAPA
            </div>
          )}
        </div>

        {/* Informações, gêneros, duração média e tempo jogado */}
        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div>
            <h3 className="line-clamp-2 text-base font-semibold tracking-tight text-zinc-100">
              {entry.title}
            </h3>

            {entry.developer && (
              <p className="truncate text-[11px] text-zinc-500 mt-0.5">
                {entry.developer}
              </p>
            )}

            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
              <span className="font-hud-mono rounded-sm border-l-2 border-[#38BDF8] bg-[#06070A]/90 px-2 py-0.5 font-medium text-zinc-200">
                {entry.platform}
              </span>
              {entry.releaseYear > 0 && (
                <span className="font-hud-mono">{entry.releaseYear}</span>
              )}
              {entry.genres.slice(0, 2).map((genre) => (
                <span
                  key={genre}
                  className="font-hud-mono rounded-sm border border-white/[0.08] bg-[#06070A]/75 px-1.5 py-0.5 text-[10px] text-zinc-300"
                >
                  {genre}
                </span>
              ))}
            </div>
          </div>

          {/* Telemetria inline: tempo jogado + média estimada para zerar (sem porcentagens) */}
          <div className="font-hud-mono mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
            <span
              className={`inline-flex items-center gap-1.5 tabular-nums ${
                isPlaying ? "text-[#10B981]" : "text-zinc-200"
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {totalTimeLabel}
            </span>
            <span className="tabular-nums text-zinc-500">
              {entry.sessionCount}{" "}
              {entry.sessionCount === 1 ? "sessão" : "sessões"}
            </span>
            {avgTimeLabel && (
              <span
                title="Tempo médio estimado para zerar (IGDB)"
                className="inline-flex items-center gap-1 tabular-nums text-[#38BDF8]"
              >
                <Hourglass className="h-3 w-3" />
                <span>Média {avgTimeLabel}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Último Checkpoint Registrado (LastCheckpointNote) */}
      <div className="relative mt-4 rounded-sm border border-white/[0.08] bg-[#06070A]/80 px-3 py-2.5">
        <div className="font-hud-mono mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
          <BookmarkCheck className="h-3 w-3 text-[#8B5CF6]" />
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
          className="hud-cut-sm inline-flex flex-1 items-center justify-center gap-1.5 border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-3 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#38BDF8]/30 active:scale-[0.98]"
        >
          <Play className="h-3.5 w-3.5 fill-current text-[#38BDF8]" />
          <span>Registrar sessão</span>
        </button>

        {isPlaying && onCompleteGame && (
          <button
            type="button"
            onClick={() => onCompleteGame(entry)}
            className="inline-flex items-center gap-1.5 rounded-sm border border-white/[0.08] bg-[#06070A] px-3 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-[#10B981]/50 hover:text-[#10B981]"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Zerar</span>
          </button>
        )}
      </div>
    </motion.article>
  );
}
