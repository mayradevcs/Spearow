import { useState } from "react";
import { Plus, RotateCcw } from "lucide-react";
import type {
  ShelfEntryDto,
  UpdateSessionRequestDto,
} from "../../../shared/api/types";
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
  canLogSession: boolean;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  onSaveEdit: (
    sessionId: string,
    payload: UpdateSessionRequestDto
  ) => Promise<void>;
  onConfirmDelete: (sessionId: string) => Promise<void>;
}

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
  canLogSession,
  onOpenLogSession,
  onSaveEdit,
  onConfirmDelete,
}: SaveSlotsTimelineProps) {
  const [activeAction, setActiveAction] = useState<{
    slotId: string;
    mode: "edit" | "delete";
  } | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);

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
      <div className="space-y-3 rounded-lg border border-dashed border-white/15 bg-[#0B0F17]/60 px-4 py-5 text-center">
        <Ps2MemoryCardIcon className="mx-auto h-8 w-8 text-zinc-400" />
        <p className="text-xs text-zinc-400">
          Nenhum save slot registrado ainda
        </p>

        {lastCheckpointNote && (
          <div className="rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/[0.07] px-3 py-2 text-left">
            <p className="font-hud-mono text-[10px] uppercase tracking-wider text-[#FBBF24]">
              Checkpoint salvo na estante
            </p>
            <p className="mt-1 text-xs text-[#FDE68A]">“{lastCheckpointNote}”</p>
          </div>
        )}

        {canLogSession && (
          <button
            type="button"
            onClick={() => onOpenLogSession?.(entry)}
            className="font-hud-mono inline-flex items-center gap-1 rounded-md border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-3 py-1.5 text-[11px] font-semibold text-[#BAE6FD] transition-colors hover:bg-[#38BDF8]/25 hover:text-white"
          >
            <Plus className="h-3 w-3 text-[#38BDF8]" />
            <span>Gravar primeiro save slot</span>
          </button>
        )}
      </div>
    );
  }

  const orderedSlots = newestFirst
    ? [...displayedSlots].reverse()
    : displayedSlots;
  const latestSlot = displayedSlots[displayedSlots.length - 1]!;
  const hasPreviousSlots = displayedSlots.length > 1;
  const previousCount = displayedSlots.length - 1;
  const shouldCollapse = collapsePrevious && hasPreviousSlots && !isExpanded;
  const visibleSlots = shouldCollapse ? [latestSlot] : orderedSlots;

  const releaseDatePart = entry.firstReleaseDate
    ? extractIsoDatePart(entry.firstReleaseDate)
    : "";
  const minSessionDate =
    releaseDatePart ||
    (entry.releaseYear > 0 ? `${entry.releaseYear}-01-01` : undefined);

  return (
    <div className="space-y-2.5">
      <ul
        className={
          shouldCollapse
            ? "space-y-2.5"
            : "relative space-y-3 pl-6 before:absolute before:left-2 before:top-3 before:bottom-3 before:w-px before:bg-gradient-to-b before:from-[#38BDF8]/55 before:via-[#8B5CF6]/45 before:to-transparent"
        }
      >
        {visibleSlots.map(({ session, slotNumber, isFirst, isLast }) => (
          <SaveSlotCard
            key={session.id}
            session={session}
            slotNumber={slotNumber}
            totalSlotsCount={totalSlotsCount}
            isFirst={isFirst}
            isLast={isLast}
            entryStatus={entry.status}
            minDate={minSessionDate}
            canMutate={canMutate}
            isMutating={isMutating}
            showTimelineNode={!shouldCollapse}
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
              : `Ver todos os ${previousCount} saves anteriores →`}
        </button>
      )}
    </div>
  );
}
