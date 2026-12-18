import { motion } from "motion/react";
import { Clock, PauseCircle, Play } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { resolveEstimatedCampaignMinutes } from "../../../shared/lib/campaignRuns";
import {
  abbreviatePlatform,
  formatCampaignHours,
  formatDurationCompact,
} from "../../../shared/lib/formatters";

export interface BacklogGameCardProps {
  entry: ShelfEntryDto;
  isPausedTab: boolean;
  isHighlighted: boolean;
  isStarting: boolean;
  onStartGame: (entryId: string) => void;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  onOpenCampaignDrawer: (entry: ShelfEntryDto) => void;
}

export function BacklogGameCard({
  entry,
  isPausedTab,
  isHighlighted,
  isStarting,
  onStartGame,
  onOpenLogSession,
  onOpenCampaignDrawer,
}: BacklogGameCardProps) {
  const estLabel = formatCampaignHours(resolveEstimatedCampaignMinutes(entry));

  return (
    <motion.article
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={`hud-panel group flex flex-col overflow-hidden rounded-sm transition-all ${
        isHighlighted
          ? "border-[#8B5CF6] ring-1 ring-[#8B5CF6]/70 shadow-[0_0_24px_-4px_rgba(139,92,246,0.55)]"
          : "hover:border-[#38BDF8]/55"
      }`}
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#06070A]">
        <button
          type="button"
          onClick={() => onOpenCampaignDrawer(entry)}
          aria-label={`Ver detalhes de ${entry.title}`}
          className="block h-full w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
        >
          {entry.coverUrl ? (
            <img
              src={entry.coverUrl}
              alt={entry.title}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-108"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#161C2B] p-3 text-center font-sans text-xs font-medium text-zinc-400">
              {entry.title}
            </div>
          )}
        </button>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#06070A] via-[#06070A]/75 to-transparent"
        />

        {isPausedTab ? (
          <span className="font-hud-mono pointer-events-none absolute top-2 right-2 inline-flex items-center gap-1 rounded-sm border border-[#F59E0B]/50 bg-[#06070A]/90 px-1.5 py-0.5 text-[9px] font-semibold text-[#FCD34D]">
            <PauseCircle className="h-2.5 w-2.5" />
            {entry.totalMinutes > 0
              ? formatDurationCompact(entry.totalMinutes)
              : "Pausado"}
          </span>
        ) : estLabel ? (
          <span className="font-hud-mono pointer-events-none absolute top-2 right-2 inline-flex items-center gap-1 rounded-sm border border-white/15 bg-[#06070A]/85 px-1.5 py-0.5 text-[9px] text-zinc-200">
            <Clock className="h-2.5 w-2.5 text-[#38BDF8]" />~{estLabel}
          </span>
        ) : null}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3">
          <p className="font-sans line-clamp-2 text-sm font-semibold leading-snug text-zinc-100">
            {entry.title}
          </p>
          <p className="font-hud-mono mt-0.5 truncate text-[10px] text-zinc-300">
            {abbreviatePlatform(entry.platform)}
            {entry.releaseYear > 0 ? ` • ${entry.releaseYear}` : ""}
          </p>
        </div>
      </div>

      <div className="p-2.5 bg-[#0D1017]">
        {onOpenLogSession ? (
          <button
            type="button"
            onClick={() => onOpenLogSession(entry)}
            className="hud-cut-sm inline-flex w-full items-center justify-center gap-1.5 border border-[#38BDF8]/45 bg-[#38BDF8]/15 hover:bg-[#38BDF8]/25 px-2.5 py-1.5 text-[11px] font-semibold text-[#38BDF8] hover:text-white transition-colors"
          >
            <Play className="h-3 w-3 fill-current" />
            <span>{isPausedTab ? "Retomar sessão" : "Registrar sessão"}</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={isStarting}
            onClick={() => onStartGame(entry.id)}
            className="hud-cut-sm inline-flex w-full items-center justify-center gap-1.5 border border-[#10B981]/45 bg-[#10B981]/15 hover:bg-[#10B981]/25 px-2.5 py-1.5 text-[11px] font-semibold text-[#10B981] hover:text-white transition-colors disabled:opacity-60"
          >
            <Play className="h-3 w-3 fill-current" />
            <span>{isPausedTab ? "Retomar" : "Começar"}</span>
          </button>
        )}
      </div>
    </motion.article>
  );
}
