import { useState } from "react";
import { CirclePause, RotateCcw } from "lucide-react";
import type {
  ShelfEntryDto,
  UpdateSessionRequestDto,
} from "../../../shared/api/types";
import { useDlcMarks } from "../../../shared/dlc/dlcApi";
import {
  extractIsoDatePart,
  type NumberedSaveSlot,
} from "../lib/campaignDrawerHelpers";
import { Ps2MemoryCardIcon } from "../../../shared/ui/Ps2MemoryCardIcon";
import { SaveSlotCard } from "./SaveSlotCard";

export interface SaveSlotsTimelineProps {
  entry: ShelfEntryDto;
  displayedSlots: NumberedSaveSlot[];
  totalSlotsCount: number;
  newestFirst?: boolean;
  collapsePrevious?: boolean;
  showEmptyState?: boolean;
  lastCheckpointNote: string | null;
  isLoading: boolean;
  errorMessage: string | null;
  onRetry?: () => void;
  isMutating: boolean;
  canMutate: boolean;
  onSaveEdit: (
    sessionId: string,
    payload: UpdateSessionRequestDto
  ) => Promise<void>;
  onConfirmDelete: (sessionId: string) => Promise<void>;
}

/** Quantos saves aparecem antes de "ver mais". */
const VISIVEIS = 6;

export function SaveSlotsTimeline({
  entry,
  displayedSlots,
  totalSlotsCount,
  newestFirst = false,
  collapsePrevious = false,
  showEmptyState = true,
  lastCheckpointNote,
  isLoading,
  errorMessage,
  onRetry,
  isMutating,
  canMutate,
  onSaveEdit,
  onConfirmDelete,
}: SaveSlotsTimelineProps) {
  const [activeAction, setActiveAction] = useState<{
    slotId: string;
    mode: "edit" | "delete";
  } | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  // Só quando há slot de DLC no jogo é que os do jogo base precisam dizer quem são.
  const gameMarks = useDlcMarks().filter((mark) => mark.gameId === entry.gameId);
  const hasDlcSlots = gameMarks.some((mark) => mark.totalMinutes > 0);

  if (isLoading) {
    return (
      <div data-testid="drawer-loading" className="space-y-3" aria-busy="true">
        {[0, 1].map((idx) => (
          <div
            key={idx}
            className="h-20 animate-pulse rounded-lg border border-white/[0.08] bg-[#111622]"
          />
        ))}
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div
        role="alert"
        className="space-y-3 rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-center"
      >
        <p className="text-xs text-rose-200">{errorMessage}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="font-hud-mono inline-flex items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-1.5 text-[11px] font-semibold text-rose-100 transition-colors hover:bg-rose-500/25"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Tentar novamente</span>
          </button>
        )}
      </div>
    );
  }

  if (displayedSlots.length === 0) {
    if (!showEmptyState) return null;
    return (
      <div className="space-y-3">
        {lastCheckpointNote ? (
          <figure className={`hud-cut-sm px-3 py-2 ${entry.status === "pausados" ? "bg-[#FBBF24]/10" : "bg-[#34D399]/10"}`}>
            <figcaption className={`font-hud-mono flex items-center gap-1.5 text-[11px] ${entry.status === "pausados" ? "text-[#FBBF24]" : "text-[#34D399]"}`}>
              {entry.pauseNoteAt || entry.status === "pausados" ? (
                <CirclePause className="h-4 w-4 shrink-0" />
              ) : (
                <Ps2MemoryCardIcon className="h-4 w-4 shrink-0" />
              )}
              {entry.pauseNoteAt
                ? `Nota de pausa · ${new Date(entry.pauseNoteAt).toLocaleDateString("pt-BR")}`
                : "Nota"}
              <span className="text-zinc-400">· nenhuma sessão registrada ainda</span>
            </figcaption>
            <blockquote className="mt-0.5 break-words text-xs italic text-zinc-100">“{lastCheckpointNote}”</blockquote>
          </figure>
        ) : (
          <p className="flex items-center gap-2 text-xs text-zinc-400">
            <Ps2MemoryCardIcon className="h-5 w-5 text-zinc-500" />
            Nenhum save slot registrado ainda
          </p>
        )}
      </div>
    );
  }

  const orderedSlots = newestFirst
    ? [...displayedSlots].reverse()
    : displayedSlots;
  const hasPreviousSlots = displayedSlots.length > VISIVEIS;
  const previousCount = displayedSlots.length - VISIVEIS;
  const shouldCollapse = collapsePrevious && hasPreviousSlots && !isExpanded;
  const visibleSlots = shouldCollapse
    ? newestFirst
      ? orderedSlots.slice(0, VISIVEIS)
      : orderedSlots.slice(-VISIVEIS)
    : orderedSlots;

  const releaseDatePart = entry.firstReleaseDate
    ? extractIsoDatePart(entry.firstReleaseDate)
    : "";
  const minSessionDate =
    releaseDatePart ||
    (entry.releaseYear > 0 ? `${entry.releaseYear}-01-01` : undefined);

  return (
    <div className="space-y-2.5">
      <ul className="relative space-y-3 pl-6 before:absolute before:left-2 before:top-3 before:bottom-3 before:w-px before:bg-white/15">
        {visibleSlots.map(({ session, slotNumber, isFirst, isLast }) => (
          <SaveSlotCard
            key={session.id}
            session={session}
            slotNumber={slotNumber}
            totalSlotsCount={totalSlotsCount}
            isFirst={isFirst}
            isLast={isLast}
            dlcName={gameMarks.find((mark) => mark.igdbId === session.dlcIgdbId)?.name}
            showBaseLabel={hasDlcSlots}
            entryStatus={entry.status}
            minDate={minSessionDate}
            canMutate={canMutate}
            isMutating={isMutating}
            activeAction={
              activeAction?.slotId === session.id ? activeAction.mode : "none"
            }
            onStartEdit={() =>
              setActiveAction({ slotId: session.id, mode: "edit" })
            }
            onStartDelete={() =>
              setActiveAction({ slotId: session.id, mode: "delete" })
            }
            onCancelAction={() => setActiveAction(null)}
            onSaveEdit={onSaveEdit}
            onConfirmDelete={onConfirmDelete}
          />
        ))}
      </ul>

      {collapsePrevious && hasPreviousSlots && (
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="font-hud-mono inline-flex items-center text-[11px] font-medium text-[#38BDF8] transition-colors hover:text-[#7DD3FC] hover:underline focus:outline-none"
        >
          {isExpanded
            ? "Ocultar saves anteriores"
            : previousCount === 1
              ? "Ver 1 save anterior →"
              : `Ver mais ${previousCount} saves anteriores →`}
        </button>
      )}
    </div>
  );
}
