import { motion } from "motion/react";
import { Dices, Play, Sparkles, X } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { resolveEstimatedCampaignMinutes } from "../../../shared/lib/campaignRuns";
import {
  abbreviatePlatform,
  formatCampaignHours,
} from "../../../shared/lib/formatters";

export interface BacklogRouletteBannerProps {
  pickedEntry: ShelfEntryDto;
  canSpinAnother: boolean;
  onStartGame: (entryId: string) => Promise<void>;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  onSpinAnother: () => void;
  onClose: () => void;
}

export function BacklogRouletteBanner({
  pickedEntry,
  canSpinAnother,
  onStartGame,
  onOpenLogSession,
  onSpinAnother,
  onClose,
}: BacklogRouletteBannerProps) {
  const estLabel = formatCampaignHours(
    resolveEstimatedCampaignMinutes(pickedEntry)
  );

  return (
    <motion.div
      key={pickedEntry.id}
      initial={{ opacity: 0, y: -10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.98 }}
      transition={{ duration: 0.24, ease: "easeOut" }}
      data-testid="backlog-roulette-result"
      className="hud-panel hud-brackets relative overflow-hidden rounded-sm border-[#8B5CF6]/55 bg-[#0D1017] p-4 shadow-xl"
    >
      {pickedEntry.coverUrl && (
        <>
          <img
            src={pickedEntry.coverUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover blur-3xl opacity-20 saturate-150"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06070A]/92 via-[#06070A]/84 to-[#06070A]/94"
          />
        </>
      )}

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          {pickedEntry.coverUrl && (
            <img
              src={pickedEntry.coverUrl}
              alt={pickedEntry.title}
              className="h-16 w-12 shrink-0 rounded-sm border border-[#8B5CF6]/50 object-cover shadow-lg"
            />
          )}
          <div className="min-w-0">
            <p className="font-hud-mono inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-[#C4B5FD]">
              <Sparkles className="h-3 w-3" />
              <span>Sorteado para sua próxima sessão</span>
            </p>
            <p className="truncate text-xl font-bold text-white">
              {pickedEntry.title}
            </p>
            <p className="font-hud-mono text-[11px] text-zinc-400">
              {abbreviatePlatform(pickedEntry.platform)}
              {pickedEntry.genres[0] ? ` • ${pickedEntry.genres[0]}` : ""}
              {estLabel ? ` • ~${estLabel}` : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (onOpenLogSession) {
                onOpenLogSession(pickedEntry);
              } else {
                void onStartGame(pickedEntry.id);
              }
            }}
            className="hud-cut-sm inline-flex items-center gap-1.5 border border-[#10B981]/60 bg-[#10B981]/20 px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#10B981]/30 hud-glow-emerald"
          >
            <Play className="h-3.5 w-3.5 fill-current text-[#10B981]" />
            <span>
              {onOpenLogSession ? "Registrar sessão" : "Começar agora"}
            </span>
          </button>

          {canSpinAnother && (
            <button
              type="button"
              onClick={onSpinAnother}
              className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-white/[0.12] bg-[#06070A] px-3 py-2 text-[11px] text-zinc-300 hover:border-[#8B5CF6]/50 hover:text-white"
            >
              <Dices className="h-3 w-3" />
              <span>Outro</span>
            </button>
          )}

          <button
            type="button"
            aria-label="Fechar sugestão sorteada"
            onClick={onClose}
            className="rounded-sm border border-white/[0.1] bg-[#06070A] p-1.5 text-zinc-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}
