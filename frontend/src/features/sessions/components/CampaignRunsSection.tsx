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
import { useAutoDismiss } from "../../../shared/lib/useAutoDismiss";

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
  onSaveSlotEdit,
  onConfirmSlotDelete,
}: CampaignRunsSectionProps) {
  const [activeAction, setActiveAction] = useState<{
    runId: string;
    mode: "edit" | "delete";
  } | null>(null);
  const [runFeedback, setRunFeedback] = useState<string | null>(null);
  useAutoDismiss(runFeedback, () => setRunFeedback(null));

  const [showAll, setShowAll] = useState(false);
  const isOpenEntry = entry.status === "jogando-agora" || entry.status === "pausados";
  const limit = isOpenEntry ? 1 : 3;
  const hidden = displayRuns.length - limit;

  if (displayRuns.length === 0) return null;

  const playingRun = displayRuns.find(({ run }) => run.status === "jogando-agora")?.run;
  const [newestSave] = displayRuns
    .flatMap(({ run, slots }) => slots.map((slot) => ({ run, playedAt: slot.session.playedAt })))
    .sort((a, b) => b.playedAt.localeCompare(a.playedAt));
  const lastPlayedRunId =
    !playingRun && newestSave && new Date(newestSave.playedAt).getFullYear() === new Date().getFullYear()
      ? newestSave.run.id
      : null;

  return (
    <section aria-label="Campanhas e replays" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-hud-mono text-[0.625rem] font-medium uppercase tracking-widest text-[#C4B5FD]">
          CAMPANHAS &amp; REPLAYS
        </h4>
        {completedRunsCount > 0 && (
          <span className="font-hud-mono text-[0.625rem] tabular-nums text-zinc-400">
            {completedRunsCount}{" "}
            {completedRunsCount === 1 ? "zerado" : "zerados"}
          </span>
        )}
      </div>

      {runFeedback && (
        <p
          role="status"
          className="font-hud-mono rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 px-2.5 py-1.5 text-[0.6875rem] text-[#6EE7B7]"
        >
          {runFeedback}
        </p>
      )}

      <div className="space-y-5">
        {displayRuns.slice(0, showAll ? undefined : limit).map(({ run, runNumber, slots }, idx) => {
          const mode =
            activeAction?.runId === run.id ? activeAction.mode : "none";

          return (
            <CampaignRunCard
              key={run.id}
              entry={entry}
              run={run}
              runNumber={runNumber}
              tag={run.id === (playingRun?.id ?? lastPlayedRunId) ? "Run atual" : null}
              isTopRun={idx === 0}
              totalRunsCount={totalRunsCount}
              targetEntryId={targetEntryId}
              canMutateRuns={canMutateRuns}
              gameReplayPlatforms={gameReplayPlatforms}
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
              onSaveSlotEdit={onSaveSlotEdit}
              onConfirmSlotDelete={onConfirmSlotDelete}
            />
          );
        })}
      </div>

      {hidden > 0 && (
        <button type="button" onClick={() => setShowAll(!showAll)} className="font-hud-mono text-xs text-[#38BDF8] hover:underline">
          {showAll ? "Mostrar menos" : `+ ${hidden} ${hidden === 1 ? "run" : "runs"}${isOpenEntry ? (hidden === 1 ? " anterior" : " anteriores") : ""}`}
        </button>
      )}
    </section>
  );
}
