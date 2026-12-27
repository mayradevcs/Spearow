import type { ShelfEntryDto, ShelfStatusSlug } from "../../../shared/api/types";
import { useDlcMarks } from "../../../shared/dlc/dlcApi";
import { activeDlc } from "../../../shared/dlc/dlcEntries";
import { CampaignDrawer, LogSessionModal } from "../../sessions";
import { CompleteGameModal } from "./CompleteGameModal";
import { PauseGameModal } from "./PauseGameModal";
import { PlatformPromptModal } from "./PlatformPromptModal";
import type { PendingPlatform } from "../hooks/useShelfActions";
import type { ShelfTabKey } from "../lib/shelfTabs";

export interface ShelfModalsProps {
  activeTab: ShelfTabKey;
  drawerEntry: ShelfEntryDto | null;
  sessionModalEntry: ShelfEntryDto | null;
  pausingEntry: ShelfEntryDto | null;
  completingEntry: ShelfEntryDto | null;
  pendingPlatform: PendingPlatform | null;
  onChoosePlatform: (platform: string) => Promise<void>;
  onCancelPlatform: () => void;
  onCloseDrawer: () => void;
  onSetSessionModalEntry: (entry: ShelfEntryDto | null) => void;
  onClosePausing: () => void;
  onCloseCompleting: () => void;
  onGameRemoved: (message: string) => void;
  onPromotedToPlaying: () => void;
  onCardMoveStatus: (
    entry: ShelfEntryDto,
    nextStatus: ShelfStatusSlug
  ) => Promise<void>;
  onConfirmPause: (
    entry: ShelfEntryDto,
    payload: { checkpointNote: string | null }
  ) => Promise<void>;
  onConfirmCompletion: (
    entry: ShelfEntryDto,
    payload: { completionYear: number | null; platform: string }
  ) => Promise<void>;
}

export function ShelfModals({
  activeTab,
  drawerEntry,
  sessionModalEntry,
  pausingEntry,
  completingEntry,
  pendingPlatform,
  onChoosePlatform,
  onCancelPlatform,
  onCloseDrawer,
  onSetSessionModalEntry,
  onClosePausing,
  onCloseCompleting,
  onGameRemoved,
  onPromotedToPlaying,
  onCardMoveStatus,
  onConfirmPause,
  onConfirmCompletion,
}: ShelfModalsProps) {
  const marks = useDlcMarks();
  return (
    <>
      <CampaignDrawer
        entry={drawerEntry}
        open={drawerEntry !== null}
        onOpenChange={(open) => {
          if (!open) onCloseDrawer();
        }}
        onOpenLogSession={(selected) => {
          if (selected.status !== "finalizados" || activeDlc(selected, marks)) {
            onSetSessionModalEntry(selected);
          }
        }}
        onGameRemoved={(_gameId, message) => onGameRemoved(message)}
        onChangeStatus={onCardMoveStatus}
      />

      <LogSessionModal
        entry={sessionModalEntry}
        open={sessionModalEntry !== null}
        onOpenChange={(open) => {
          if (!open) onSetSessionModalEntry(null);
        }}
        onLogged={(wasPromotedToPlaying) => {
          if (
            wasPromotedToPlaying &&
            (activeTab === "quero-jogar" || activeTab === "pausados")
          ) {
            onPromotedToPlaying();
          }
        }}
      />

      <PauseGameModal
        entry={pausingEntry}
        open={pausingEntry !== null}
        onOpenChange={(open) => {
          if (!open) onClosePausing();
        }}
        onConfirm={onConfirmPause}
      />

      <CompleteGameModal
        entry={completingEntry}
        open={completingEntry !== null}
        onOpenChange={(open) => {
          if (!open) onCloseCompleting();
        }}
        onConfirm={onConfirmCompletion}
      />

      {pendingPlatform && (
        <PlatformPromptModal
          entry={pendingPlatform.entry}
          onChoose={onChoosePlatform}
          onClose={onCancelPlatform}
        />
      )}
    </>
  );
}
