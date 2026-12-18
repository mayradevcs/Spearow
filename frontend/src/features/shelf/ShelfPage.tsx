import { useNavigate } from "react-router";
import { motion } from "motion/react";
import type {
  PlayerProgressionSummary,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../shared/api/types";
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
  progression?: PlayerProgressionSummary | null;
  onCompleteGame?: (
    entryId: string,
    payload: {
      completedMainStory: boolean;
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
  onBulkMoveStatus?: (gameIds: string[], status: ShelfStatusSlug) => Promise<void>;
  onBulkRemoveFromShelf?: (gameIds: string[]) => Promise<void>;
  onOpenCommandPalette?: () => void;
}

export function ShelfPage({
  shelf: shelfProp,
  progression: progressionProp,
  onCompleteGame,
  onMoveStatus,
  onBulkMoveStatus,
  onBulkRemoveFromShelf,
  onOpenCommandPalette,
}: ShelfPageProps) {
  const navigate = useNavigate();

  const actions = useShelfActions({
    shelfProp,
    progressionProp,
    onCompleteGame,
    onMoveStatus,
    onExitAbandoned: () => ctrl.setShowingAbandoned(false),
  });

  const ctrl = useShelfPageController(actions.effectiveShelf);

  const bulk = useShelfBulkEdit({
    effectiveShelf: actions.effectiveShelf,
    filteredEntries: ctrl.filteredEntries,
    onBulkMoveStatus,
    onBulkRemoveFromShelf,
    onConfirmCompletion: actions.handleConfirmCompletion,
    onCardMoveStatus: actions.handleCardMoveStatus,
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      className="space-y-3 pb-10"
    >
      <ShelfHeader
        activeTab={ctrl.activeTab}
        showingAbandoned={ctrl.showingAbandoned}
        tabCounts={ctrl.tabSummary.tabCounts}
        abandonedCount={ctrl.tabSummary.abandonedEntries.length}
        onSelectTab={ctrl.handleSelectTab}
        onToggleAbandoned={ctrl.handleToggleAbandoned}
        onOpenCommandPalette={onOpenCommandPalette}
      />

      <div ref={ctrl.controlBarRef}>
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
          onDateFilterChange={ctrl.filterState.setDateFilter}
          onGameTypeChange={ctrl.filterState.setGameType}
          onSortByChange={ctrl.filterState.setSortBy}
          onResetAllFilters={ctrl.handleResetAllFilters}
        />
      </div>

      <ShelfBulkToolbar
        visible={bulk.isBulkEditing && ctrl.filteredEntries.length > 0}
        selectedCount={bulk.selectedGameIds.length}
        allSelected={
          ctrl.filteredEntries.length > 0 &&
          ctrl.filteredEntries.every((e) =>
            bulk.selectedGameIds.includes(e.gameId)
          )
        }
        bulkTargetStatus={bulk.bulkTargetStatus}
        confirmingBulkRemove={bulk.confirmingBulkRemove}
        isApplyingBulk={bulk.isApplyingBulk}
        bulkFeedback={bulk.bulkFeedback}
        canRemove={Boolean(onBulkRemoveFromShelf)}
        onSelectAll={bulk.handleBulkSelectAll}
        onChangeTargetStatus={bulk.setBulkTargetStatus}
        onApplyStatus={() => void bulk.handleApplyBulkStatus()}
        onRequestRemove={() => bulk.setConfirmingBulkRemove(true)}
        onCancelRemove={() => bulk.setConfirmingBulkRemove(false)}
        onConfirmRemove={() => void bulk.handleConfirmBulkRemove()}
      />

      <ShelfContentView
        tabEntriesCount={ctrl.tabSummary.tabEntries.length}
        filteredEntries={ctrl.filteredEntries}
        isCompletedTab={ctrl.isCompletedTab}
        showingAbandoned={ctrl.showingAbandoned}
        activeTab={ctrl.activeTab}
        currentSectionLabel={ctrl.currentSectionLabel}
        viewMode={ctrl.viewMode}
        isBulkEditing={bulk.isBulkEditing}
        selectedGameIds={bulk.selectedGameIds}
        onToggleBulkSelection={bulk.toggleBulkSelection}
        onResetAllFilters={ctrl.handleResetAllFilters}
        onOpenCommandPalette={onOpenCommandPalette}
        onOpenLogSession={actions.setSessionModalEntry}
        onCompleteGame={actions.handleOpenCompleteModal}
        onPauseGame={actions.handleOpenPauseModal}
        onMoveStatus={(selected, nextStatus) =>
          void actions.handleCardMoveStatus(selected, nextStatus)
        }
        onOpenCampaignDrawer={(selected) =>
          actions.setDrawerGameId(selected.gameId)
        }
        onUpdatePlatform={actions.handleCardUpdatePlatform}
      />

      <ShelfModals
        activeTab={ctrl.activeTab}
        drawerEntry={actions.drawerEntry}
        sessionModalEntry={actions.sessionModalEntry}
        pausingEntry={actions.pausingEntry}
        completingEntry={actions.completingEntry}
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
