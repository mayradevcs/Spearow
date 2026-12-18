import { useState } from "react";
import { Pencil, RotateCcw } from "lucide-react";
import type {
  CampaignRun,
  CompletionTier,
  ShelfEntryDto,
  UpdateSessionRequestDto,
} from "../../../shared/api/types";
import { getShelfStatusMeta } from "../../../shared/constants/shelfStatus";
import {
  COMPLETION_TIER_LABELS,
  getErrorMessage,
  type NumberedSaveSlot,
  type UpdateRunPayload,
} from "../lib/campaignDrawerHelpers";
import { CampaignRunEditForm } from "./CampaignRunEditForm";
import { SaveSlotsTimeline } from "./SaveSlotsTimeline";

export interface CampaignRunCardProps {
  entry: ShelfEntryDto;
  run: CampaignRun;
  runNumber: number;
  isTopRun: boolean;
  totalRunsCount: number;
  targetEntryId: string;
  canMutateRuns: boolean;
  gameReplayPlatforms: string[];
  occupiedByOtherRunsSet: Set<string>;
  tierDurationLabels: Record<Exclude<CompletionTier, "None">, string | null>;
  maxYear: number;
  isUnreleased?: boolean;
  activeAction: "none" | "edit" | "delete";
  onStartEdit: () => void;
  onStartDelete: () => void;
  onCancelAction: () => void;
  onUpdateRun?: (
    userGameId: string,
    runId: string,
    payload: UpdateRunPayload
  ) => Promise<void>;
  onDeleteRun?: (userGameId: string, runId: string) => Promise<void>;
  onSuccessFeedback: (message: string) => void;
  runSlots: NumberedSaveSlot[];
  totalSlotsCount: number;
  newestFirst: boolean;
  lastCheckpointNote: string | null;
  isLoadingSlots: boolean;
  slotsErrorMessage: string | null;
  onRetrySlots?: () => void;
  isMutatingSlots: boolean;
  canMutateSlots: boolean;
  canLogSession: boolean;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  onSaveSlotEdit: (
    sessionId: string,
    payload: UpdateSessionRequestDto
  ) => Promise<void>;
  onConfirmSlotDelete: (sessionId: string) => Promise<void>;
}

export function CampaignRunCard({
  entry,
  run,
  runNumber,
  isTopRun,
  totalRunsCount,
  targetEntryId,
  canMutateRuns,
  gameReplayPlatforms,
  occupiedByOtherRunsSet,
  tierDurationLabels,
  maxYear,
  isUnreleased = false,
  activeAction,
  onStartEdit,
  onStartDelete,
  onCancelAction,
  onUpdateRun,
  onDeleteRun,
  onSuccessFeedback,
  runSlots,
  totalSlotsCount,
  newestFirst,
  lastCheckpointNote,
  isLoadingSlots,
  slotsErrorMessage,
  onRetrySlots,
  isMutatingSlots,
  canMutateSlots,
  canLogSession,
  onOpenLogSession,
  onSaveSlotEdit,
  onConfirmSlotDelete,
}: CampaignRunCardProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isActiveRun = run.status === "jogando-agora";
  const isCompletedRun = run.status === "finalizados";
  const isReplayRun = run.isReplay || runNumber > 1;
  const tierLabel =
    run.completionTier !== "None"
      ? COMPLETION_TIER_LABELS[run.completionTier]
      : null;
  const statusMeta = getShelfStatusMeta(run.status);

  const showEmptyForThisRun =
    runSlots.length === 0 &&
    !isCompletedRun &&
    (isActiveRun || (totalSlotsCount === 0 && isTopRun));
  const shouldRenderSlotsBlock =
    runSlots.length > 0 ||
    showEmptyForThisRun ||
    (isTopRun && (isLoadingSlots || Boolean(slotsErrorMessage)));

  const handleConfirmDelete = async () => {
    if (!onDeleteRun) return;
    setDeleteError(null);
    setIsDeleting(true);
    try {
      await onDeleteRun(targetEntryId, run.id);
      onCancelAction();
      onSuccessFeedback("Campanha excluída com sucesso. Progressão recalculada.");
    } catch (err) {
      setDeleteError(
        getErrorMessage(err, "Não foi possível excluir esta campanha.")
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      data-testid={`campaign-run-${run.id}`}
      className={`rounded-lg border px-3.5 py-3 transition-colors ${
        isActiveRun
          ? "border-[#10B981]/50 bg-[#111622]"
          : "border-white/10 bg-[#111622]"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="font-hud-mono flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-200">
            <span className="font-semibold text-[#38BDF8]">
              RUN #{runNumber}
            </span>
            <span className="text-zinc-600">·</span>
            <span className="font-semibold text-white">{run.platform}</span>

            {isActiveRun ? (
              <span className="rounded-sm border border-[#10B981]/45 bg-[#10B981]/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#6EE7B7]">
                JOGANDO
              </span>
            ) : (
              <>
                {run.completedYear ? (
                  <>
                    <span className="text-zinc-600">·</span>
                    <span className="tabular-nums text-zinc-300">
                      {run.completedYear}
                    </span>
                  </>
                ) : null}
                {isCompletedRun && tierLabel && (
                  <>
                    <span className="text-zinc-600">·</span>
                    <span className="text-zinc-300">{tierLabel}</span>
                  </>
                )}
              </>
            )}

            {isReplayRun && (
              <span className="inline-flex items-center gap-1 text-[10px] text-[#D8B4FE]">
                <RotateCcw className="h-2.5 w-2.5" />
                <span>Replay</span>
              </span>
            )}

            {!isActiveRun && (
              <span
                className={`rounded-sm border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${statusMeta.badgeClass}`}
              >
                {statusMeta.shortLabel}
              </span>
            )}
          </div>

          {isActiveRun && (
            <p className="font-hud-mono text-[10px] text-zinc-400">
              {tierLabel
                ? `Sessão atual em andamento · Estilo: ${tierLabel}`
                : "Sessão atual em andamento"}
            </p>
          )}
        </div>

        {canMutateRuns && activeAction === "none" && onUpdateRun && (
          <button
            type="button"
            onClick={onStartEdit}
            aria-label={`Editar run ${runNumber}`}
            className="font-hud-mono inline-flex shrink-0 items-center gap-1 rounded-md border border-white/10 bg-[#161C2B] px-2 py-1 text-[10px] text-zinc-300 transition-colors hover:border-[#38BDF8]/50 hover:text-white"
          >
            <Pencil className="h-2.5 w-2.5" />
            <span>Editar</span>
          </button>
        )}
      </div>

      {activeAction === "edit" && onUpdateRun && (
        <CampaignRunEditForm
          run={run}
          index={runNumber - 1}
          targetEntryId={targetEntryId}
          gameReplayPlatforms={gameReplayPlatforms}
          occupiedByOtherRunsSet={occupiedByOtherRunsSet}
          tierDurationLabels={tierDurationLabels}
          releaseYear={entry.releaseYear}
          maxYear={maxYear}
          isUnreleased={isUnreleased}
          onCancel={onCancelAction}
          onStartDelete={
            onDeleteRun
              ? () => {
                  setDeleteError(null);
                  onStartDelete();
                }
              : undefined
          }
          onUpdateRun={onUpdateRun}
          onSuccessFeedback={onSuccessFeedback}
        />
      )}

      {activeAction === "delete" && onDeleteRun && (
        <div className="mt-2.5 space-y-2 border-t border-rose-500/25 pt-2.5">
          {deleteError && (
            <p role="alert" className="font-hud-mono text-[10px] text-rose-300">
              {deleteError}
            </p>
          )}
          <p className="text-[11px] leading-relaxed text-rose-200">
            {totalRunsCount > 1
              ? "Excluir esta campanha removerá também os checkpoints/notas vinculados a ela e recalculará seu XP."
              : "Esta é a única campanha deste jogo. Excluir também removerá o jogo da sua estante e recalculará seu XP."}
          </p>
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              disabled={isDeleting}
              onClick={onCancelAction}
              className="rounded-md border border-white/10 bg-[#161C2B] px-2.5 py-1 text-[10px] text-zinc-300 hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => void handleConfirmDelete()}
              className="font-hud-mono rounded-md border border-rose-500/60 bg-rose-500/20 px-2.5 py-1 text-[10px] font-semibold text-rose-100 hover:bg-rose-500/30 disabled:opacity-50"
            >
              {isDeleting ? "Excluindo..." : "Confirmar exclusão"}
            </button>
          </div>
        </div>
      )}

      {shouldRenderSlotsBlock && (
        <div className="mt-3 border-t border-white/[0.06] pt-3">
          <SaveSlotsTimeline
            entry={entry}
            displayedSlots={runSlots}
            totalSlotsCount={totalSlotsCount}
            newestFirst={newestFirst}
            collapsePrevious
            showEmptyState={showEmptyForThisRun}
            lastCheckpointNote={lastCheckpointNote}
            isLoading={isTopRun ? isLoadingSlots : false}
            errorMessage={isTopRun ? slotsErrorMessage : null}
            onRetry={onRetrySlots}
            isMutating={isMutatingSlots}
            canMutate={canMutateSlots}
            canLogSession={canLogSession}
            onOpenLogSession={onOpenLogSession}
            onSaveEdit={onSaveSlotEdit}
            onConfirmDelete={onConfirmSlotDelete}
          />
        </div>
      )}
    </div>
  );
}
