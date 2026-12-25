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
  const [abandonedRequested, setShowingAbandoned] = useState(false);
  // Sem abandonados o botão some; a visão não pode ficar presa nele.
  const showingAbandoned =
    abandonedRequested && effectiveShelf.some((e) => e.status === "abandonados");
  const [filtersExpanded, setFiltersExpanded] = useState(false);

  const activeTab = resolveActiveTab(
    statusSlug ?? searchParams.get("status") ?? undefined
  );
  const isCompletedTab = activeTab === "zerados" && !showingAbandoned;

  const tabSummary = useMemo(
    () => computeShelfTabSummary(effectiveShelf, activeTab, showingAbandoned),
    [effectiveShelf, activeTab, showingAbandoned]
  );

  const filterState = useShelfFilters(tabSummary.tabEntries, {
    includeDurationTypes: showingAbandoned || activeTab !== "quero-jogar",
  });

  const filteredEntries = filterState.filteredEntries;
  const hasActiveFilters = filterState.hasActiveFilters;

  const handleResetAllFilters = () => {
    filterState.resetFilters();
  };

  const handleSelectTab = () => {
    setShowingAbandoned(false);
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
