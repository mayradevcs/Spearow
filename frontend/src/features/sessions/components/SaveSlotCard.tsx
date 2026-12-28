import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { formatDurationCompact } from "../../../shared/lib/formatters";
import { Ps2MemoryCardIcon } from "../../../shared/ui/Ps2MemoryCardIcon";
import type {
  GameSessionItemDto,
  ShelfStatusSlug,
  UpdateSessionRequestDto,
} from "../../../shared/api/types";
import {
  formatSlotDatePtBr,
  formatSlotNumber,
  getErrorMessage,
} from "../lib/campaignDrawerHelpers";
import { SaveSlotEditForm } from "./SaveSlotEditForm";

export interface SaveSlotCardProps {
  session: GameSessionItemDto;
  slotNumber: number;
  totalSlotsCount: number;
  isFirst: boolean;
  isLast: boolean;
  dlcName?: string;
  showBaseLabel?: boolean;
  entryStatus: ShelfStatusSlug;
  canMutate: boolean;
  isMutating: boolean;
  activeAction: "none" | "edit" | "delete";
  onStartEdit: () => void;
  onStartDelete: () => void;
  onCancelAction: () => void;
  onSaveEdit: (
    sessionId: string,
    payload: UpdateSessionRequestDto
  ) => Promise<void>;
  onConfirmDelete: (sessionId: string) => Promise<void>;
}

export function SaveSlotCard({
  session,
  slotNumber,
  totalSlotsCount,
  isFirst,
  isLast,
  dlcName,
  showBaseLabel,
  entryStatus,
  canMutate,
  isMutating,
  activeAction,
  onStartEdit,
  onStartDelete,
  onCancelAction,
  onSaveEdit,
  onConfirmDelete,
}: SaveSlotCardProps) {
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDelete = async () => {
    setDeleteError(null);
    try {
      await onConfirmDelete(session.id);
      onCancelAction();
    } catch (err) {
      setDeleteError(
        getErrorMessage(err, "Não foi possível apagar o save slot.")
      );
    }
  };

  return (
    <li data-testid={`save-slot-${session.id}`} className="relative">
      <span
        aria-hidden="true"
        className={`absolute -left-[21px] ${session.checkpointNote ? "top-4" : "top-2"} h-2.5 w-2.5 rounded-[2px] border bg-[#0B0F17] ${
          dlcName ? "border-[#F472B6]" : isLast ? "border-[#8B5CF6]" : "border-[#38BDF8]"
        }`}
      />

      <article
        className={`hud-cut-sm px-3 transition-colors ${
          !session.checkpointNote
            ? "py-0.5"
            : entryStatus === "pausados"
              ? "bg-[#FBBF24]/10 py-2 hover:bg-[#FBBF24]/20"
              : "bg-[#34D399]/10 py-2 hover:bg-[#34D399]/20"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="font-hud-mono flex min-w-0 flex-1 flex-wrap items-center gap-1.5 text-xs">
            <span className={`inline-flex items-center gap-1.5 ${entryStatus === "pausados" ? "text-[#FBBF24]" : "text-[#34D399]"}`}>
              <Ps2MemoryCardIcon className="h-4 w-4 shrink-0" />
              SLOT #{formatSlotNumber(slotNumber)}
            </span>

            {dlcName ? (
              <span className="order-last min-w-0 break-words text-[#F472B6]">DLC · {dlcName}</span>
            ) : (
              showBaseLabel && <span className="text-[#38BDF8]">Jogo principal</span>
            )}

            {isFirst && totalSlotsCount >= 2 && (
              <span className="uppercase text-zinc-300">
                DIA 1
              </span>
            )}

            {isLast && !dlcName && entryStatus !== "finalizados" && (
              <span className="uppercase text-zinc-300">
                ÚLTIMO SAVE
              </span>
            )}

            <span className="text-zinc-200">{formatSlotDatePtBr(session.playedAt)}</span>
            <span className="text-white">· {formatDurationCompact(session.durationMinutes)}</span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {canMutate && activeAction === "none" && (
              <>
                {session.canEdit && (
                  <button
                    type="button"
                    aria-label={`Editar save slot ${slotNumber}`}
                    title="Editar sessão"
                    onClick={onStartEdit}
                    className="p-1 text-zinc-300 hover:text-[#38BDF8]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`Apagar save slot ${slotNumber}`}
                  title="Apagar sessão"
                  onClick={() => {
                    setDeleteError(null);
                    onStartDelete();
                  }}
                  className="p-1 text-zinc-300 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {activeAction === "edit" ? (
          <SaveSlotEditForm
            session={session}
            isMutating={isMutating}
            onCancel={onCancelAction}
            onSave={onSaveEdit}
          />
        ) : activeAction === "delete" ? (
          <div className="mt-3 space-y-2.5 border-t border-rose-500/25 pt-3">
            <p className="text-xs text-rose-200">
              Apagar o{" "}
              <strong className="font-hud-mono">
                SLOT #{formatSlotNumber(slotNumber)}
              </strong>
              ? O último checkpoint será recalculado.
            </p>
            {deleteError && (
              <p
                role="alert"
                className="rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[0.6875rem] text-rose-200"
              >
                {deleteError}
              </p>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isMutating}
                onClick={onCancelAction}
                className="rounded-md border border-white/10 bg-[#161C2B] px-3 py-1.5 text-xs text-zinc-300 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isMutating}
                onClick={() => void handleDelete()}
                className="font-hud-mono rounded-md border border-rose-500/60 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-100 hover:bg-rose-500/30 disabled:opacity-50"
              >
                {isMutating ? "Apagando..." : "Confirmar exclusão"}
              </button>
            </div>
          </div>
        ) : session.checkpointNote ? (
          <p className="mt-1 break-words text-[0.8125rem] text-white">“{session.checkpointNote}”</p>
        ) : null}
      </article>
    </li>
  );
}
