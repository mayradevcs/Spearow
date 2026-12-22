import type {
  PlayerProgressionSummary,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../../shared/api/types";
import { RankCatalogModal } from "../../../shared/ui/RankCatalogModal";
import { CampaignDrawer } from "../../sessions";
import { CompleteGameModal, PauseGameModal } from "../../shelf";

export interface ProfileActionModalsProps {
  completingEntry: ShelfEntryDto | null;
  pausingEntry: ShelfEntryDto | null;
  drawerEntry: ShelfEntryDto | null;
  rankModalOpen: boolean;
  progression: PlayerProgressionSummary | null;
  onCloseComplete: () => void;
  onClosePause: () => void;
  onCloseDrawer: () => void;
  onRankModalOpenChange: (open: boolean) => void;
  onRequestComplete: (entry: ShelfEntryDto) => void;
  onRequestPause: (entry: ShelfEntryDto) => void;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  onCompleteGame: (
    entryId: string,
    payload: {
      completedMainStory: boolean;
      completed100Percent: boolean;
      completionYear: number | null;
      platform?: string;
    }
  ) => Promise<void>;
  onMoveStatus: (
    entryId: string,
    status: Exclude<ShelfStatusSlug, "finalizados">,
    options?: { checkpointNote?: string | null }
  ) => Promise<void>;
}

export function ProfileActionModals({
  completingEntry,
  pausingEntry,
  drawerEntry,
  rankModalOpen,
  progression,
  onCloseComplete,
  onClosePause,
  onCloseDrawer,
  onRankModalOpenChange,
  onRequestComplete,
  onRequestPause,
  onOpenLogSession,
  onCompleteGame,
  onMoveStatus,
}: ProfileActionModalsProps) {
  return (
    <>
      <CompleteGameModal
        entry={completingEntry}
        open={completingEntry !== null}
        onOpenChange={(open) => {
          if (!open) onCloseComplete();
        }}
        onConfirm={async (entry, payload) => {
          await onCompleteGame(entry.id, {
            completedMainStory: true,
            completed100Percent: false,
            completionYear: payload.completionYear,
            platform: payload.platform,
          });
        }}
      />

      <PauseGameModal
        entry={pausingEntry}
        open={pausingEntry !== null}
        onOpenChange={(open) => {
          if (!open) onClosePause();
        }}
        onConfirm={async (entry, payload) => {
          await onMoveStatus(entry.id, "pausados", {
            checkpointNote: payload.checkpointNote,
          });
        }}
      />

      <CampaignDrawer
        entry={drawerEntry}
        open={drawerEntry !== null}
        onOpenChange={(open) => {
          if (!open) onCloseDrawer();
        }}
        onOpenLogSession={onOpenLogSession}
        onChangeStatus={async (targetEntry, nextStatus) => {
          if (nextStatus === "finalizados") {
            onRequestComplete(targetEntry);
            return;
          }
          if (nextStatus === "pausados") {
            onRequestPause(targetEntry);
            return;
          }
          await onMoveStatus(targetEntry.id, nextStatus);
        }}
      />

      {progression && (
        <RankCatalogModal
          open={rankModalOpen}
          onOpenChange={onRankModalOpenChange}
          progression={progression}
        />
      )}
    </>
  );
}
