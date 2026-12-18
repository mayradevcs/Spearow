import type { ShelfEntryDto, ShelfStatusSlug } from "../../../shared/api/types";
import { CampaignDrawer, LogSessionModal } from "../../sessions";
import { CompleteGameModal } from "./CompleteGameModal";
import { PauseGameModal } from "./PauseGameModal";
import type { ShelfTabKey } from "../lib/shelfTabs";

export interface ShelfModalsProps {
  activeTab: ShelfTabKey;
  drawerEntry: ShelfEntryDto | null;
  sessionModalEntry: ShelfEntryDto | null;
  pausingEntry: ShelfEntryDto | null;
  completingEntry: ShelfEntryDto | null;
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
  return (
    <>
      <CampaignDrawer
        entry={drawerEntry}
        open={drawerEntry !== null}
        onOpenChange={(open) => {
          if (!open) onCloseDrawer();
        }}
        onOpenLogSession={(selected) => {
          if (selected.status !== "finalizados") {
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
    </>
  );
}
