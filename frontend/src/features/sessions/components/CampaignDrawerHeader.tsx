import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowDownUp,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import {
  formatUnreleasedTag,
  getShelfStatusMeta,
} from "../../../shared/constants/shelfStatus";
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

  return (
    <>
      <div className="relative shrink-0 overflow-hidden border-b border-white/[0.08] bg-[#111622] px-5 pb-4 pt-5">
        {entry.coverUrl && (
          <img
            src={entry.coverUrl}
            alt=""
            aria-hidden="true"
            data-testid="drawer-ambient-glow"
            className="pointer-events-none absolute -top-12 left-0 h-56 w-full scale-125 object-cover blur-3xl opacity-20"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0B0F17]/45 via-[#111622]/85 to-[#111622]"
        />

        <div className="relative z-10 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-[#38BDF8]">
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
                <div className="flex h-full w-full items-center justify-center text-[10px] text-zinc-500">
                  SEM CAPA
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <Dialog.Title className="line-clamp-2 text-xl font-bold leading-snug text-zinc-100">
                {entry.title}
              </Dialog.Title>
              {subtitleParts.length > 0 && (
                <p className="font-hud-mono truncate text-[11px] text-zinc-400">
                  {subtitleParts.join(" · ")}
                </p>
              )}
              <Dialog.Description className="sr-only">
                Linha do tempo cronológica de save slots e sessões da campanha.
              </Dialog.Description>

              <div className="font-hud-mono flex items-center text-[10px]">
                <span
                  className={`rounded-sm border px-2 py-0.5 font-semibold uppercase tracking-wider ${statusMeta.badgeClass}`}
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
              className="hud-cut-sm font-hud-mono inline-flex items-center gap-1.5 border border-[#38BDF8]/55 bg-[#38BDF8]/18 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#38BDF8]/28"
            >
              <Plus className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>Novo Save Slot</span>
            </button>
          ) : !showChangeStatusButton && !canStartReplay ? (
            <span className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-500">
              Memória da campanha
            </span>
          ) : null}

          {showChangeStatusButton && (
            <button
              type="button"
              aria-expanded={activePanel === "status"}
              onClick={onToggleStatusPanel}
              className={`font-hud-mono inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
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
              className="font-hud-mono inline-flex items-center gap-1.5 rounded-lg border border-[#8B5CF6]/50 bg-[#8B5CF6]/15 px-3 py-1.5 text-[11px] font-semibold text-[#D8B4FE] transition-colors hover:bg-[#8B5CF6]/25"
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
            className="font-hud-mono inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#111622] px-2.5 py-1.5 text-[11px] text-zinc-300 transition-colors hover:border-[#38BDF8]/45 hover:text-white"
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
