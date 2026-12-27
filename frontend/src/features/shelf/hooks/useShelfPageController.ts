import { useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import type { ShelfEntryDto } from "../../../shared/api/types";
import type { ShelfViewMode } from "../lib/shelfFilterTypes";
import { useShelfFilters } from "./useShelfFilters";
import {
  computeShelfTabSummary,
  resolveActiveTab,
} from "../lib/shelfTabs";

export function useShelfPageController(effectiveShelf: ShelfEntryDto[]) {
  const { statusSlug } = useParams<{ statusSlug?: string }>();
  const [searchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState<ShelfViewMode>("grid");
  const [filtersExpanded, setFiltersExpanded] = useState(false);

  const activeTab = resolveActiveTab(
    statusSlug ?? searchParams.get("status") ?? undefined
  );
  const isCompletedTab = activeTab === "zerados";

  const tabSummary = useMemo(
    () => computeShelfTabSummary(effectiveShelf, activeTab),
    [effectiveShelf, activeTab]
  );

  const filterState = useShelfFilters(tabSummary.tabEntries, {
    includeDurationTypes: activeTab !== "quero-jogar",
  });

  const filteredEntries = filterState.filteredEntries;
  const hasActiveFilters = filterState.hasActiveFilters;

  const handleResetAllFilters = () => {
    filterState.resetFilters();
  };

  const currentSectionLabel = tabSummary.currentTabConfig.label;

  return {
    viewMode,
    setViewMode,
    filtersExpanded,
    toggleFiltersExpanded: () => setFiltersExpanded((prev) => !prev),
    activeTab,
    isCompletedTab,
    tabSummary,
    filterState,
    filteredEntries,
    hasActiveFilters,
    currentSectionLabel,
    handleResetAllFilters,
  };
}
