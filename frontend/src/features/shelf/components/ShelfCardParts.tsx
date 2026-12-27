import { CirclePause } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { Ps2MemoryCardIcon } from "../../../shared/ui/Ps2MemoryCardIcon";
import { buildShelfCardViewModel } from "./shelfCardHelpers";

export function ShelfCardCoverButton({
  entry,
  onOpenCampaignDrawer,
  className,
}: {
  entry: ShelfEntryDto;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
  className: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpenCampaignDrawer?.(entry)}
      aria-label={`Ver save slots de ${entry.title}`}
      className={className}
    >
      {entry.coverUrl ? (
        <img
          src={entry.coverUrl}
          alt={entry.title}
          loading="lazy"
          className="h-full w-full object-cover transition-[filter] duration-300 group-hover:brightness-110"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[#161C2B] text-[9px] text-zinc-500">
          SEM CAPA
        </div>
      )}
    </button>
  );
}

/** A caixa do save slot. Sem `onClick`, é só leitura. */
export function SaveSlotBox({
  label,
  note,
  paused = false,
  pauseIcon = false,
  onClick,
}: {
  label: string;
  note: string;
  paused?: boolean;
  pauseIcon?: boolean;
  onClick?: () => void;
}) {
  const Box = onClick ? "button" : "div";
  const background = paused ? "bg-[#FBBF24]/10" : "bg-[#34D399]/10";
  const hover = paused ? "hover:bg-[#FBBF24]/20" : "hover:bg-[#34D399]/20";
  return (
    <Box
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`hud-cut-sm block w-full px-2.5 py-1.5 text-left ${background} ${onClick ? `transition-colors ${hover}` : ""}`}
    >
      <span className={`font-hud-mono flex items-center gap-1.5 text-[11px] ${paused ? "text-[#FBBF24]" : "text-[#34D399]"}`}>
        {pauseIcon ? <CirclePause className="h-4 w-4 shrink-0" /> : <Ps2MemoryCardIcon className="h-4 w-4 shrink-0" />}
        {label}
      </span>
      <span className="mt-0.5 line-clamp-2 text-xs italic text-zinc-100">“{note}”</span>
    </Box>
  );
}

/** A anotação de onde parou. */
export function Checkpoint({ entry, onOpen }: { entry: ShelfEntryDto; onOpen: (e: ShelfEntryDto) => void }) {
  const vm = buildShelfCardViewModel(entry);
  if (!vm.checkpoint) return null;
  const label = entry.pauseNoteAt
    ? `Nota de pausa · ${new Date(entry.pauseNoteAt).toLocaleDateString("pt-BR")}`
    : entry.noteFromSlot
      ? [vm.slotLabel, vm.lastPlayedLabel].filter(Boolean).join(" · ")
      : "Nota";
  return (
    <SaveSlotBox
      label={label}
      note={vm.checkpoint}
      paused={vm.isPaused}
      pauseIcon={Boolean(entry.pauseNoteAt) || (vm.isPaused && !entry.noteFromSlot)}
      onClick={() => onOpen(entry)}
    />
  );
}
