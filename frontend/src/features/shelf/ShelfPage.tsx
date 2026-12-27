import { useState } from "react";
import { useNavigate } from "react-router";
import { motion } from "motion/react";
import type {
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../shared/api/types";
import { ApiError } from "../../shared/api/apiClient";
import { useDlcMarks, useSaveDlcMark } from "../../shared/dlc/dlcApi";
import { dlcEntries, type ShelfEntryWithDlc } from "../../shared/dlc/dlcEntries";
import { ShelfBulkToolbar } from "./components/ShelfBulkToolbar";
import { ShelfContentView } from "./components/ShelfContentView";
import { ShelfControlBar } from "./components/ShelfControlBar";
import { ShelfHeader } from "./components/ShelfHeader";
import { ShelfModals } from "./components/ShelfModals";
import { useShelfActions } from "./hooks/useShelfActions";
import { useShelfBulkEdit } from "./hooks/useShelfBulkEdit";
import { useShelfPageController } from "./hooks/useShelfPageController";

export interface ShelfPageProps {
  shelf?: ShelfEntryDto[];
  onCompleteGame?: (
    entryId: string,
    payload: {
      completed100Percent: boolean;
      completionYear: number | null;
      platform?: string;
    }
  ) => Promise<void>;
  onMoveStatus?: (
    entryId: string,
    status: Exclude<ShelfStatusSlug, "finalizados">,
    options?: {
      checkpointNote?: string | null;
      platform?: string;
      playedPlatform?: string | null;
      completionYear?: number | null;
    }
  ) => Promise<void>;
  onOpenCommandPalette?: () => void;
}

export function ShelfPage({
  shelf: shelfProp,
  onCompleteGame,
  onMoveStatus,
  onOpenCommandPalette,
}: ShelfPageProps) {
  const navigate = useNavigate();

  const actions = useShelfActions({
    shelfProp,
    onCompleteGame,
    onMoveStatus,
  });

  const marks = useDlcMarks();
  const saveDlc = useSaveDlcMark();
  const ctrl = useShelfPageController([...actions.effectiveShelf, ...dlcEntries(actions.effectiveShelf, marks)]);

  const [actionError, setActionError] = useState<string | null>(null);

  const moveStatus = (entry: ShelfEntryDto, nextStatus: ShelfStatusSlug) => {
    setActionError(null);
    const { dlc } = entry as ShelfEntryWithDlc;
    if (dlc) {
      saveDlc.mutate(
        {
          runId: dlc.runId,
          igdbId: dlc.igdbId,
          status: nextStatus,
          completedYear: nextStatus === "finalizados" ? new Date().getFullYear() : null,
        },
        {
          onError: (error) =>
            setActionError(
              error instanceof ApiError && error.status === 400 ? error.message : "Não foi possível atualizar a DLC. Tente novamente."
            ),
        }
      );
      return;
    }
    actions.handleCardMoveStatus(entry, nextStatus).catch(() =>
      setActionError("Não foi possível atualizar o jogo. Tente novamente.")
    );
  };

  // Os cards de DLC ficam fora da edição em massa: ela mudaria o status do jogo base.
  const baseEntries = ctrl.filteredEntries.filter((e) => !(e as ShelfEntryWithDlc).dlc);
  const bulk = useShelfBulkEdit({
    effectiveShelf: actions.effectiveShelf,
    filteredEntries: baseEntries,
    viewKey: ctrl.activeTab,
    onError: setActionError,
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      className="hud-chamfered space-y-3 pb-10"
    >
      <ShelfHeader
        activeTab={ctrl.activeTab}
        onOpenCommandPalette={onOpenCommandPalette}
      />

      <div>
        <ShelfControlBar
          filters={ctrl.filterState.filters}
          options={ctrl.filterState.options}
          activeFilterChips={ctrl.filterState.activeFilterChips}
          hasActiveFilters={ctrl.hasActiveFilters}
          filteredCount={ctrl.filteredEntries.length}
          filtersExpanded={ctrl.filtersExpanded}
          onToggleFiltersExpanded={ctrl.toggleFiltersExpanded}
          isBulkEditing={bulk.isBulkEditing}
          onToggleBulkMode={bulk.toggleBulkMode}
          viewMode={ctrl.viewMode}
          onChangeViewMode={ctrl.setViewMode}
          onQueryChange={ctrl.filterState.setQuery}
          onPlatformChange={ctrl.filterState.setPlatform}
          onGenreChange={ctrl.filterState.setGenre}
          onThemeChange={ctrl.filterState.setTheme}
          onDeveloperChange={ctrl.filterState.setDeveloper}
          onFranchiseChange={ctrl.filterState.setFranchise}
          onGameTypeChange={ctrl.filterState.setGameType}
          onSortByChange={ctrl.filterState.setSortBy}
          onResetAllFilters={ctrl.handleResetAllFilters}
        />
      </div>

      <ShelfBulkToolbar
        visible={bulk.isBulkEditing && baseEntries.length > 0}
        selectedCount={bulk.selectedGameIds.length}
        allSelected={
          baseEntries.length > 0 &&
          baseEntries.every((e) =>
            bulk.selectedGameIds.includes(e.gameId)
          )
        }
        bulkTargetStatus={bulk.bulkTargetStatus}
        isApplyingBulk={bulk.isApplyingBulk}
        bulkFeedback={bulk.bulkFeedback}
        onSelectAll={bulk.handleBulkSelectAll}
        onChangeTargetStatus={bulk.setBulkTargetStatus}
        onApplyStatus={() => void bulk.handleApplyBulkStatus()}
      />

      {actionError && (
        <p role="alert" className="text-xs text-rose-300">
          {actionError}
        </p>
      )}

      {actions.isShelfError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 py-10 text-sm text-rose-300">
          <span>Não foi possível carregar sua estante.</span>
          <button type="button" onClick={actions.refetchShelf} className="underline hover:text-white">
            Tentar de novo
          </button>
        </div>
      ) : actions.isShelfLoading ? (
        <p role="status" className="py-10 text-sm text-zinc-400">
          Carregando sua estante...
        </p>
      ) : (
          <ShelfContentView
            tabEntriesCount={ctrl.tabSummary.tabEntries.length}
            filteredEntries={bulk.isBulkEditing ? baseEntries : ctrl.filteredEntries}
            isCompletedTab={ctrl.isCompletedTab}
            activeTab={ctrl.activeTab}
            currentSectionLabel={ctrl.currentSectionLabel}
            viewMode={ctrl.viewMode}
            isBulkEditing={bulk.isBulkEditing}
            selectedGameIds={bulk.selectedGameIds}
            onToggleBulkSelection={bulk.toggleBulkSelection}
            onResetAllFilters={ctrl.handleResetAllFilters}
            onOpenCommandPalette={onOpenCommandPalette}
            onOpenLogSession={actions.setSessionModalEntry}
            onPauseGame={actions.handleOpenPauseModal}
            onMoveStatus={moveStatus}
            onOpenCampaignDrawer={(selected) =>
              actions.setDrawerGameId(selected.gameId)
            }
          />
      )}

      <ShelfModals
        activeTab={ctrl.activeTab}
        drawerEntry={actions.drawerEntry}
        sessionModalEntry={actions.sessionModalEntry}
        pausingEntry={actions.pausingEntry}
        completingEntry={actions.completingEntry}
        pendingPlatform={actions.pendingPlatform}
        onChoosePlatform={actions.handleChoosePlatform}
        onCancelPlatform={actions.cancelPendingPlatform}
        onCloseDrawer={actions.closeDrawer}
        onSetSessionModalEntry={actions.setSessionModalEntry}
        onClosePausing={() => actions.setPausingEntry(null)}
        onCloseCompleting={() => actions.setCompletingEntry(null)}
        onGameRemoved={(message) => {
          actions.setDrawerGameId(null);
          bulk.setBulkFeedback(message);
        }}
        onPromotedToPlaying={() => navigate("/estante/jogando-agora")}
        onCardMoveStatus={actions.handleCardMoveStatus}
        onConfirmPause={actions.handleConfirmPause}
        onConfirmCompletion={actions.handleConfirmCompletion}
      />
    </motion.div>
  );
}
