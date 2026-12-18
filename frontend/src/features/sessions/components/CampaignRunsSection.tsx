import { useState } from "react";
import type {
  CompletionTier,
  ShelfEntryDto,
  UpdateSessionRequestDto,
} from "../../../shared/api/types";
import type {
  DisplayCampaignRun,
  UpdateRunPayload,
} from "../lib/campaignDrawerHelpers";
import { CampaignRunCard } from "./CampaignRunCard";

export interface CampaignRunsSectionProps {
  entry: ShelfEntryDto;
  displayRuns: DisplayCampaignRun[];
  totalRunsCount: number;
  completedRunsCount: number;
  totalSlotsCount: number;
  newestFirst: boolean;
  targetEntryId: string;
  canMutateRuns: boolean;
  gameReplayPlatforms: string[];
  tierDurationLabels: Record<Exclude<CompletionTier, "None">, string | null>;
  maxYear: number;
  isUnreleased?: boolean;
  onUpdateRun?: (
    userGameId: string,
    runId: string,
    payload: UpdateRunPayload
  ) => Promise<void>;
  onDeleteRun?: (userGameId: string, runId: string) => Promise<void>;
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

export function CampaignRunsSection({
  entry,
  displayRuns,
  totalRunsCount,
  completedRunsCount,
  totalSlotsCount,
  newestFirst,
  targetEntryId,
  canMutateRuns,
  gameReplayPlatforms,
  tierDurationLabels,
  maxYear,
  isUnreleased = false,
  onUpdateRun,
  onDeleteRun,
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
}: CampaignRunsSectionProps) {
  const [activeAction, setActiveAction] = useState<{
    runId: string;
    mode: "edit" | "delete";
  } | null>(null);
  const [runFeedback, setRunFeedback] = useState<string | null>(null);

  if (displayRuns.length === 0) return null;

  return (
    <section aria-label="Campanhas e replays" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-hud-mono text-[10px] font-semibold uppercase tracking-widest text-[#8B5CF6]">
          CAMPANHAS &amp; REPLAYS
        </h4>
        {completedRunsCount > 0 && (
          <span className="font-hud-mono text-[10px] tabular-nums text-zinc-400">
            {completedRunsCount}{" "}
            {completedRunsCount === 1 ? "zerado" : "zerados"}
          </span>
        )}
      </div>

      {runFeedback && (
        <p
          role="status"
          className="font-hud-mono rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 px-2.5 py-1.5 text-[11px] text-[#6EE7B7]"
        >
          {runFeedback}
        </p>
      )}

      <div className="space-y-2.5">
        {displayRuns.map(({ run, runNumber, slots }, idx) => {
          const occupiedByOtherRunsSet = new Set(
            displayRuns
              .filter((r) => r.run.id !== run.id)
              .map((r) => r.run.platform.trim().toLowerCase())
          );

          const mode =
            activeAction?.runId === run.id ? activeAction.mode : "none";

          return (
            <CampaignRunCard
              key={run.id}
              entry={entry}
              run={run}
              runNumber={runNumber}
              isTopRun={idx === 0}
              totalRunsCount={totalRunsCount}
              targetEntryId={targetEntryId}
              canMutateRuns={canMutateRuns}
              gameReplayPlatforms={gameReplayPlatforms}
              occupiedByOtherRunsSet={occupiedByOtherRunsSet}
              tierDurationLabels={tierDurationLabels}
              maxYear={maxYear}
              isUnreleased={isUnreleased}
              activeAction={mode}
              onStartEdit={() => {
                setRunFeedback(null);
                setActiveAction({ runId: run.id, mode: "edit" });
              }}
              onStartDelete={() => {
                setRunFeedback(null);
                setActiveAction({ runId: run.id, mode: "delete" });
              }}
              onCancelAction={() => setActiveAction(null)}
              onUpdateRun={onUpdateRun}
              onDeleteRun={onDeleteRun}
              onSuccessFeedback={setRunFeedback}
              runSlots={slots}
              totalSlotsCount={totalSlotsCount}
              newestFirst={newestFirst}
              lastCheckpointNote={lastCheckpointNote}
              isLoadingSlots={isLoadingSlots}
              slotsErrorMessage={slotsErrorMessage}
              onRetrySlots={onRetrySlots}
              isMutatingSlots={isMutatingSlots}
              canMutateSlots={canMutateSlots}
              canLogSession={canLogSession}
              onOpenLogSession={onOpenLogSession}
              onSaveSlotEdit={onSaveSlotEdit}
              onConfirmSlotDelete={onConfirmSlotDelete}
            />
          );
        })}
      </div>
    </section>
  );
}
