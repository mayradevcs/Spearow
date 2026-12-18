import { useContext } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { QueryClientContext } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { useOptionalAuth } from "../../../app/AuthContext";
import type {
  CampaignRun,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../../shared/api/types";
import {
  useConnectedCampaignDrawer,
  useStandaloneCampaignDrawer,
} from "../hooks/useCampaignDrawerData";
import { useCampaignDrawerViewModel } from "../hooks/useCampaignDrawerViewModel";
import type { ReplayPayload, UpdateRunPayload } from "../lib/campaignDrawerHelpers";
import { CampaignDrawerHeader } from "./CampaignDrawerHeader";
import { CampaignReplayForm } from "./CampaignReplayForm";
import { CampaignRunsSection } from "./CampaignRunsSection";
import { CampaignStatusPanel } from "./CampaignStatusPanel";
import { SaveSlotsTimeline } from "./SaveSlotsTimeline";

export interface CampaignDrawerProps {
  entry: ShelfEntryDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  onRegisterReplay?: (
    userGameId: string,
    payload: ReplayPayload
  ) => Promise<CampaignRun[] | void>;
  onUpdateRun?: (
    userGameId: string,
    runId: string,
    payload: UpdateRunPayload
  ) => Promise<CampaignRun[] | void>;
  onGameRemoved?: (gameId: string, message: string) => void;
  onChangeStatus?: (
    entry: ShelfEntryDto,
    nextStatus: ShelfStatusSlug
  ) => Promise<void> | void;
}

type ConnectedDrawerData = ReturnType<typeof useConnectedCampaignDrawer>;

type CampaignDrawerViewProps = Pick<
  CampaignDrawerProps,
  "entry" | "open" | "onOpenChange" | "onOpenLogSession" | "onChangeStatus"
> &
  Omit<
    ConnectedDrawerData,
    "onRegisterReplay" | "onUpdateRun" | "onDeleteRun" | "onChangeStatus" | "onRetry"
  > &
  Partial<
    Pick<
      ConnectedDrawerData,
      "onRegisterReplay" | "onUpdateRun" | "onDeleteRun" | "onRetry"
    >
  >;

function CampaignDrawerView({
  entry,
  open,
  onOpenChange,
  onOpenLogSession,
  runs,
  sessions,
  lastCheckpointNote,
  isLoading,
  errorMessage,
  onRetry,
  isMutating,
  canMutate,
  canMutateRuns,
  onSaveEdit,
  onConfirmDelete,
  onRegisterReplay,
  onUpdateRun,
  onDeleteRun,
  onChangeStatus,
}: CampaignDrawerViewProps) {
  const vm = useCampaignDrawerViewModel({
    entry,
    open,
    runs,
    sessions,
    canMutateRuns,
    hasOnOpenLogSession: Boolean(onOpenLogSession),
    hasOnRegisterReplay: Boolean(onRegisterReplay),
    hasOnUpdateRun: Boolean(onUpdateRun),
    hasOnChangeStatus: Boolean(onChangeStatus),
  });

  if (!entry) return null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm"
              />
            </Dialog.Overlay>

            <Dialog.Content asChild>
              <motion.aside
                data-testid="campaign-drawer"
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "spring", stiffness: 360, damping: 34 }}
                className="fixed inset-y-0 right-0 z-40 flex w-full max-w-lg flex-col border-l border-white/10 bg-[#0B0F17] shadow-2xl focus:outline-none"
              >
                <CampaignDrawerHeader
                  entry={entry}
                  slotCount={vm.slotCount}
                  newestFirst={vm.newestFirst}
                  onToggleOrder={vm.toggleOrder}
                  canLogSession={vm.canLogSession}
                  onOpenLogSession={onOpenLogSession}
                  showChangeStatusButton={vm.showChangeStatusButton}
                  activePanel={vm.activePanel}
                  onToggleStatusPanel={() => vm.togglePanel("status")}
                  canStartReplay={vm.canStartReplay}
                  onToggleReplayPanel={() => vm.togglePanel("replay")}
                />

                {vm.showChangeStatusButton &&
                  vm.activePanel === "status" &&
                  onChangeStatus && (
                    <CampaignStatusPanel
                      entry={entry}
                      onChangeStatus={onChangeStatus}
                      onClose={() => vm.setActivePanel("none")}
                    />
                  )}

                {vm.activePanel === "replay" &&
                  vm.canStartReplay &&
                  onRegisterReplay && (
                    <CampaignReplayForm
                      entry={entry}
                      gameReplayPlatforms={vm.gameReplayPlatforms}
                      registeredRunPlatformsSet={vm.registeredRunPlatformsSet}
                      tierDurationLabels={vm.tierDurationLabels}
                      maxYear={vm.maxYear}
                      onSubmit={onRegisterReplay}
                      onClose={() => vm.setActivePanel("none")}
                    />
                  )}

                <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
                  <CampaignRunsSection
                    entry={entry}
                    displayRuns={vm.displayRuns}
                    totalRunsCount={runs.length}
                    completedRunsCount={vm.completedRunsCount}
                    totalSlotsCount={vm.slotCount}
                    newestFirst={vm.newestFirst}
                    targetEntryId={entry.userGameId ?? entry.id}
                    canMutateRuns={canMutateRuns}
                    gameReplayPlatforms={vm.gameReplayPlatforms}
                    tierDurationLabels={vm.tierDurationLabels}
                    maxYear={vm.maxYear}
                    isUnreleased={Boolean(entry.isUnreleased)}
                    onUpdateRun={onUpdateRun}
                    onDeleteRun={onDeleteRun}
                    lastCheckpointNote={lastCheckpointNote}
                    isLoadingSlots={isLoading}
                    slotsErrorMessage={errorMessage}
                    onRetrySlots={onRetry}
                    isMutatingSlots={isMutating}
                    canMutateSlots={canMutate}
                    canLogSession={vm.canLogSession}
                    onOpenLogSession={onOpenLogSession}
                    onSaveSlotEdit={onSaveEdit}
                    onConfirmSlotDelete={onConfirmDelete}
                  />

                  {vm.displayRuns.length === 0 && (
                    <SaveSlotsTimeline
                      entry={entry}
                      displayedSlots={vm.displayedSlots}
                      totalSlotsCount={vm.slotCount}
                      newestFirst={vm.newestFirst}
                      showEmptyState={entry.status !== "finalizados"}
                      lastCheckpointNote={lastCheckpointNote}
                      isLoading={isLoading}
                      errorMessage={errorMessage}
                      onRetry={onRetry}
                      isMutating={isMutating}
                      canMutate={canMutate}
                      canLogSession={vm.canLogSession}
                      onOpenLogSession={onOpenLogSession}
                      onSaveEdit={onSaveEdit}
                      onConfirmDelete={onConfirmDelete}
                    />
                  )}
                </div>
              </motion.aside>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

function ConnectedCampaignDrawer(props: CampaignDrawerProps) {
  const data = useConnectedCampaignDrawer(props);
  return (
    <CampaignDrawerView
      entry={props.entry}
      open={props.open}
      onOpenChange={props.onOpenChange}
      onOpenLogSession={props.onOpenLogSession}
      {...data}
    />
  );
}

function StandaloneCampaignDrawer(props: CampaignDrawerProps) {
  const data = useStandaloneCampaignDrawer(props);
  return (
    <CampaignDrawerView
      entry={props.entry}
      open={props.open}
      onOpenChange={props.onOpenChange}
      onOpenLogSession={props.onOpenLogSession}
      {...data}
    />
  );
}

export function CampaignDrawer(props: CampaignDrawerProps) {
  const auth = useOptionalAuth();
  const queryClient = useContext(QueryClientContext);

  if (auth?.isAuthenticated && queryClient) {
    return <ConnectedCampaignDrawer {...props} />;
  }

  return <StandaloneCampaignDrawer {...props} />;
}
