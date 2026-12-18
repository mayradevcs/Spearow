import { useState } from "react";
import { BookmarkCheck, Calendar, Pencil, Trash2 } from "lucide-react";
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
  entryStatus: ShelfStatusSlug;
  minDate?: string;
  canMutate: boolean;
  isMutating: boolean;
  showTimelineNode?: boolean;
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
  entryStatus,
  minDate,
  canMutate,
  isMutating,
  showTimelineNode = true,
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
      {showTimelineNode && (
        <span
          aria-hidden="true"
          className={`absolute -left-[21px] top-4 h-2.5 w-2.5 rounded-[2px] border bg-[#0B0F17] ${
            isLast ? "border-[#8B5CF6] hud-glow-violet" : "border-[#38BDF8]"
          }`}
        />
      )}

      <article className="rounded-lg border border-white/10 bg-[#0B0F17]/80 p-3 transition-colors hover:border-[#38BDF8]/35">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-hud-mono flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="rounded-sm border border-[#38BDF8]/40 bg-[#38BDF8]/12 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#7DD3FC]">
              SLOT #{formatSlotNumber(slotNumber)}
            </span>

            {isFirst && totalSlotsCount >= 2 && (
              <span className="rounded-sm border border-[#10B981]/35 bg-[#10B981]/12 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#6EE7B7]">
                DIA 1
              </span>
            )}

            {isLast && (
              <span className="rounded-sm border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#D8B4FE]">
                {entryStatus === "finalizados" ? "FINAL" : "ÚLTIMO SAVE"}
              </span>
            )}

            <span className="inline-flex items-center gap-1 text-zinc-400">
              <Calendar className="h-3 w-3 text-zinc-500" />
              <span>{formatSlotDatePtBr(session.playedAt)}</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {canMutate && activeAction === "none" && (
              <>
                <button
                  type="button"
                  aria-label={`Editar save slot ${slotNumber}`}
                  title="Editar sessão"
                  onClick={onStartEdit}
                  className="rounded-md border border-white/10 bg-[#161C2B] p-1.5 text-zinc-400 transition-colors hover:border-[#38BDF8]/50 hover:text-[#38BDF8]"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  aria-label={`Apagar save slot ${slotNumber}`}
                  title="Apagar sessão"
                  onClick={() => {
                    setDeleteError(null);
                    onStartDelete();
                  }}
                  className="rounded-md border border-white/10 bg-[#161C2B] p-1.5 text-zinc-400 transition-colors hover:border-rose-500/50 hover:text-rose-300"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </>
            )}
          </div>
        </div>

        {activeAction === "edit" ? (
          <SaveSlotEditForm
            session={session}
            minDate={minDate}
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
                className="rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200"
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
          <div className="mt-2.5 flex items-start gap-2 rounded-lg border-l-2 border-l-[#8B5CF6] bg-[#161C2B] px-3 py-2">
            <BookmarkCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" />
            <p className="break-words text-xs leading-relaxed text-zinc-200">
              “{session.checkpointNote}”
            </p>
          </div>
        ) : (
          <p className="mt-2 text-xs italic text-zinc-500">
            Sessão registrada sem anotação de checkpoint.
          </p>
        )}
      </article>
    </li>
  );
}
