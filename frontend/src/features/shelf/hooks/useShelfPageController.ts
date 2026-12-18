import { useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import type { ShelfEntryDto } from "../../../shared/api/types";
import type { ShelfViewMode } from "../components/ShelfCampaignCard";
import { useShelfFilters } from "./useShelfFilters";
import {
  computeShelfTabSummary,
  resolveActiveTab,
  type ShelfTabKey,
} from "../lib/shelfTabs";

export function useShelfPageController(effectiveShelf: ShelfEntryDto[]) {
  const { statusSlug } = useParams<{ statusSlug?: string }>();
  const [searchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState<ShelfViewMode>("grid");
  const [showingAbandoned, setShowingAbandoned] = useState(false);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const controlBarRef = useRef<HTMLDivElement>(null);

  const activeTab = resolveActiveTab(
    statusSlug ?? searchParams.get("status") ?? undefined
  );
  const isCompletedTab = activeTab === "zerados" && !showingAbandoned;

  const tabSummary = useMemo(
    () => computeShelfTabSummary(effectiveShelf, activeTab, showingAbandoned),
    [effectiveShelf, activeTab, showingAbandoned]
  );

  const filterState = useShelfFilters(tabSummary.tabEntries, {
    isCompletedTab,
  });

  const filteredEntries = filterState.filteredEntries;
  const hasActiveFilters = filterState.hasActiveFilters;

  const handleResetAllFilters = () => {
    filterState.resetFilters();
  };

  const handleSelectTab = (tabKey: ShelfTabKey) => {
    setShowingAbandoned(false);
    filterState.setFilters((prev) => ({
      ...prev,
      dateFilter:
        prev.dateFilter.startsWith("completed:") && tabKey !== "zerados"
          ? "all"
          : prev.dateFilter,
    }));
  };

  const handleToggleAbandoned = () => {
    setShowingAbandoned((prev) => !prev);
  };

  const currentSectionLabel = showingAbandoned
    ? "Abandonados"
    : tabSummary.currentTabConfig.label;

  return {
    viewMode,
    setViewMode,
    showingAbandoned,
    setShowingAbandoned,
    filtersExpanded,
    toggleFiltersExpanded: () => setFiltersExpanded((prev) => !prev),
    controlBarRef,
    activeTab,
    isCompletedTab,
    tabSummary,
    filterState,
    filteredEntries,
    hasActiveFilters,
    currentSectionLabel,
    handleResetAllFilters,
    handleSelectTab,
    handleToggleAbandoned,
  };
}
