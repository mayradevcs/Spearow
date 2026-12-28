import { useState } from "react";
import { Pencil, RotateCcw } from "lucide-react";
import { PlatformIcon } from "../../../shared/ui/PlatformIcon";
import type {
  CampaignRun,
  CompletionTier,
  ShelfEntryDto,
  UpdateSessionRequestDto,
} from "../../../shared/api/types";
import { DlcSummary } from "../../../shared/dlc/DlcViews";
import {
  getShelfStatusMeta,
  COMPLETION_TIER_TEXT_CLASS,
  SHELF_STATUS_TEXT_CLASS,
} from "../../../shared/constants/shelfStatus";
import {
  COMPLETION_TIER_LABELS,
  getErrorMessage,
  type NumberedSaveSlot,
  type UpdateRunPayload,
} from "../lib/campaignDrawerHelpers";
import { CampaignRunEditForm } from "./CampaignRunEditForm";
import { RunDiary } from "./RunDiary";
import { SaveSlotsTimeline, type SaveSlotsTimelineProps } from "./SaveSlotsTimeline";

export interface CampaignRunCardProps {
  entry: ShelfEntryDto;
  run: CampaignRun;
  runNumber: number;
  tag: string | null;
  isTopRun: boolean;
  totalRunsCount: number;
  targetEntryId: string;
  canMutateRuns: boolean;
  gameReplayPlatforms: string[];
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
  tag,
  isTopRun,
  totalRunsCount,
  targetEntryId,
  canMutateRuns,
  gameReplayPlatforms,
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

  const timeline: SaveSlotsTimelineProps = {
    entry,
    displayedSlots: runSlots,
    totalSlotsCount,
    newestFirst,
    showEmptyState: showEmptyForThisRun,
    lastCheckpointNote,
    isLoading: isTopRun ? isLoadingSlots : false,
    errorMessage: isTopRun ? slotsErrorMessage : null,
    onRetry: onRetrySlots,
    isMutating: isMutatingSlots,
    canMutate: canMutateSlots,
    onSaveEdit: onSaveSlotEdit,
    onConfirmDelete: onConfirmSlotDelete,
  };

  return (
    <div
      data-testid={`campaign-run-${run.id}`}
      className="mb-8 border-l-4 border-[#8B5CF6] pl-3"
    >
      <div className="hud-cut-sm flex items-center justify-between gap-2 bg-white/[0.05] px-3 py-1.5">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="font-hud-mono flex flex-wrap items-center gap-x-2 text-xs text-zinc-300">
            <span className="font-semibold text-[#38BDF8]">Run #{runNumber}</span>
            {run.platform && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5 text-white">
                  <PlatformIcon platform={run.platform} className="h-4 w-4 shrink-0 text-zinc-400" />
                  {run.platform}
                </span>
              </>
            )}
            {!isActiveRun && run.completedYear ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums text-white">{run.completedYear}</span>
              </>
            ) : null}
            <span aria-hidden="true">·</span>
            {isCompletedRun && tierLabel ? (
              <span className={COMPLETION_TIER_TEXT_CLASS[run.completionTier]}>{tierLabel}</span>
            ) : (
              <span className={SHELF_STATUS_TEXT_CLASS[run.status]}>{statusMeta.shortLabel}</span>
            )}
            {isReplayRun && <span aria-hidden="true">·</span>}
            {isReplayRun && (
              <span role="img" aria-label="Replay" title="Replay" className="inline-flex items-center text-zinc-400">
                <RotateCcw className="h-3.5 w-3.5" />
              </span>
            )}
          </div>

          {isActiveRun && tierLabel && (
            <p className="font-hud-mono text-[0.625rem] text-zinc-400">Estilo: {tierLabel}</p>
          )}
        </div>

        {tag && (
          <span className="hud-cut-sm font-hud-mono shrink-0 bg-[#8B5CF6] px-2 py-0.5 text-[0.6875rem] font-semibold text-white">{tag}</span>
        )}

        {canMutateRuns && activeAction === "none" && onUpdateRun && (
          <button
            type="button"
            onClick={onStartEdit}
            aria-label={`Editar run ${runNumber}`}
            className="font-hud-mono inline-flex shrink-0 items-center gap-1 text-[0.6875rem] text-zinc-400 hover:text-white"
          >
            <Pencil className="h-2.5 w-2.5" />
            <span>Editar</span>
          </button>
        )}
      </div>

      {activeAction === "edit" && onUpdateRun && (
        <CampaignRunEditForm
          run={run}
          runNumber={runNumber}
          targetEntryId={targetEntryId}
          igdbId={entry.igdbId}
          gameReplayPlatforms={gameReplayPlatforms}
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

      {activeAction !== "edit" && <DlcSummary runId={run.id} />}

      {activeAction === "delete" && onDeleteRun && (
        <div className="mt-2.5 space-y-2 border-t border-rose-500/25 pt-2.5">
          {deleteError && (
            <p role="alert" className="font-hud-mono text-[0.625rem] text-rose-300">
              {deleteError}
            </p>
          )}
          <p className="text-[0.6875rem] leading-relaxed text-rose-200">
            {totalRunsCount > 1
              ? "Excluir esta campanha removerá também os checkpoints/notas e as expansões marcadas nela, e recalculará seu XP."
              : "Esta é a única campanha deste jogo. Excluir também removerá o jogo da sua estante, apagará as expansões marcadas e recalculará seu XP."}
          </p>
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              disabled={isDeleting}
              onClick={onCancelAction}
              className="rounded-md border border-white/10 bg-[#161C2B] px-2.5 py-1 text-[0.625rem] text-zinc-300 hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => void handleConfirmDelete()}
              className="font-hud-mono rounded-md border border-rose-500/60 bg-rose-500/20 px-2.5 py-1 text-[0.625rem] font-semibold text-rose-100 hover:bg-rose-500/30 disabled:opacity-50"
            >
              {isDeleting ? "Excluindo..." : "Confirmar exclusão"}
            </button>
          </div>
        </div>
      )}

      {shouldRenderSlotsBlock &&
        (activeAction === "edit" ? (
          <div className="mt-3">
            <SaveSlotsTimeline {...timeline} collapsePrevious />
          </div>
        ) : (
          <RunDiary {...timeline} run={run} runNumber={runNumber} />
        ))}
    </div>
  );
}
