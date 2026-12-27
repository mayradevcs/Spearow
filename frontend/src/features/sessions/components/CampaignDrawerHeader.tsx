import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowDownUp,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import {
  formatUnreleasedTag,
  getShelfStatusMeta,
  SHELF_STATUS_TEXT_CLASS,
} from "../../../shared/constants/shelfStatus";
import { PlatformIcon } from "../../../shared/ui/PlatformIcon";
import { Ps2MemoryCardIcon } from "../../../shared/ui/Ps2MemoryCardIcon";

export interface CampaignDrawerHeaderProps {
  entry: ShelfEntryDto;
  slotCount: number;
  newestFirst: boolean;
  onToggleOrder: () => void;
  canLogSession: boolean;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  showChangeStatusButton: boolean;
  activePanel: "none" | "status" | "replay";
  onToggleStatusPanel: () => void;
  canStartReplay: boolean;
  onToggleReplayPanel: () => void;
}

export function CampaignDrawerHeader({
  entry,
  slotCount,
  newestFirst,
  onToggleOrder,
  canLogSession,
  onOpenLogSession,
  showChangeStatusButton,
  activePanel,
  onToggleStatusPanel,
  canStartReplay,
  onToggleReplayPanel,
}: CampaignDrawerHeaderProps) {
  const statusMeta = getShelfStatusMeta(entry.status);
  const yearLabel = entry.isUnreleased
    ? formatUnreleasedTag(entry.releaseYear, entry.firstReleaseDate)
    : entry.releaseYear > 0
      ? String(entry.releaseYear)
      : null;
  const subtitleParts = [entry.developer, entry.genres?.[0], yearLabel].filter(
    Boolean
  );

  const playedOn = entry.playedPlatform ?? entry.platform;

  return (
    <>
      <div className="shrink-0 border-b border-white/[0.08] bg-[#111622] px-5 pb-4 pt-5">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-hud-mono inline-flex items-center gap-1.5 text-[0.625rem] font-semibold uppercase tracking-widest text-[#38BDF8]">
              <Ps2MemoryCardIcon className="h-3.5 w-3.5" />
              <span>Memory Card · Save Slots</span>
            </span>

            <Dialog.Close
              aria-label="Fechar gaveta de save slots"
              className="rounded-lg border border-white/10 bg-[#161C2B] p-1.5 text-zinc-400 transition-colors hover:border-[#38BDF8]/50 hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>

          <div className="flex items-start gap-4">
            <div className="aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-md border border-white/15 bg-[#0B0F17] shadow-lg">
              {entry.coverUrl ? (
                <img
                  src={entry.coverUrl}
                  alt={entry.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[0.625rem] text-zinc-500">
                  SEM CAPA
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <Dialog.Title className="line-clamp-2 text-xl font-bold leading-snug text-zinc-100">
                {entry.title}
              </Dialog.Title>
              <p className="font-hud-mono flex flex-wrap items-center gap-x-2 text-[0.6875rem] text-zinc-400">
                <span>{subtitleParts.join(" · ")}</span>
                {playedOn && (
                  <span className="inline-flex items-center gap-1.5 text-zinc-200">
                    <PlatformIcon platform={playedOn} className="h-4 w-4 shrink-0 text-zinc-400" />
                    {playedOn}
                  </span>
                )}
              </p>
              <Dialog.Description className="sr-only">
                Linha do tempo cronológica de save slots e sessões da campanha.
              </Dialog.Description>

              <div className="font-hud-mono flex items-center text-[0.625rem]">
                <span
                  className={`text-xs uppercase tracking-wider ${SHELF_STATUS_TEXT_CLASS[entry.status]}`}
                >
                  {statusMeta.shortLabel}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0B0F17] px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {canLogSession ? (
            <button
              type="button"
              onClick={() => onOpenLogSession?.(entry)}
              className={`hud-cut-sm inline-flex items-center gap-1.5 px-3 py-1.5 text-[0.6875rem] font-semibold text-[#06101A] hover:brightness-110 ${
                entry.status === "pausados" ? "bg-[#FBBF24]" : "bg-[#38BDF8]"
              }`}
            >
              {entry.status === "pausados" || entry.status === "quero-jogar" ? (
                <Play className="h-3 w-3 fill-current" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>
                {entry.status === "pausados"
                  ? "Retomar"
                  : entry.status === "quero-jogar"
                    ? "Começar"
                    : "Novo Save Slot"}
              </span>
            </button>
          ) : !showChangeStatusButton && !canStartReplay ? (
            <span className="font-hud-mono text-[0.625rem] uppercase tracking-wider text-zinc-500">
              Memória da campanha
            </span>
          ) : null}

          {showChangeStatusButton && (
            <button
              type="button"
              aria-expanded={activePanel === "status"}
              onClick={onToggleStatusPanel}
              className={`font-hud-mono inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[0.6875rem] font-semibold transition-colors ${
                activePanel === "status"
                  ? "border-[#38BDF8]/65 bg-[#38BDF8]/20 text-white"
                  : "border-white/10 bg-[#111622] text-zinc-100 hover:border-[#38BDF8]/55 hover:text-white"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>Alterar estado de jogo</span>
            </button>
          )}

          {canStartReplay && (
            <button
              type="button"
              onClick={onToggleReplayPanel}
              className="font-hud-mono inline-flex items-center gap-1.5 px-2 py-1.5 text-xs text-[#C4B5FD] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#C084FC]" />
              <span>Rejogar</span>
            </button>
          )}
        </div>

        {slotCount > 1 && (
          <button
            type="button"
            onClick={onToggleOrder}
            className="font-hud-mono inline-flex items-center gap-1.5 py-1.5 text-xs text-zinc-300 hover:text-white"
          >
            <ArrowDownUp className="h-3 w-3 text-[#8B5CF6]" />
            <span>
              {newestFirst ? "Mais recentes primeiro" : "Dia 1 → Atual"}
            </span>
          </button>
        )}
      </div>
    </>
  );
}
