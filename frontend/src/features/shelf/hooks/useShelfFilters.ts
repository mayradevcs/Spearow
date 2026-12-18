import { useCallback, useMemo, useState } from "react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { filterAndSortShelfEntries } from "../lib/shelfFilterEngine";
import {
  extractDateFilterGroups,
  extractDeveloperOptions,
  extractFranchiseOptions,
  extractGameTypeGroups,
  extractGenreOptions,
  extractPlatformOptions,
  extractThemeOptions,
} from "../lib/shelfFilterOptions";
import {
  DEFAULT_SHELF_FILTERS,
  getDateFilterLabel,
  getGameTypeFilterLabel,
  type ShelfDateFilterValue,
  type ShelfFilterState,
  type ShelfGameTypeFilterValue,
  type ShelfSortOption,
} from "../lib/shelfFilterTypes";

export interface UseShelfFiltersOptions {
  isCompletedTab?: boolean;
}

export interface ActiveFilterChip {
  key: string;
  label: string;
  onClear: () => void;
}

export function useShelfFilters(
  entries: ShelfEntryDto[],
  config: UseShelfFiltersOptions = {}
) {
  const { isCompletedTab = false } = config;
  const [filters, setFilters] = useState<ShelfFilterState>(
    DEFAULT_SHELF_FILTERS
  );

  const options = useMemo(
    () => ({
      platforms: extractPlatformOptions(entries),
      genres: extractGenreOptions(entries),
      themes: extractThemeOptions(entries),
      developers: extractDeveloperOptions(entries),
      franchises: extractFranchiseOptions(entries),
      dateGroups: extractDateFilterGroups(entries, isCompletedTab),
      gameTypeGroups: extractGameTypeGroups(entries),
    }),
    [entries, isCompletedTab]
  );

  const filteredEntries = useMemo(
    () => filterAndSortShelfEntries(entries, filters),
    [entries, filters]
  );

  const setQuery = useCallback((query: string) => {
    setFilters((prev) => ({ ...prev, query }));
  }, []);

  const setPlatform = useCallback((platform: string) => {
    setFilters((prev) => ({ ...prev, platform }));
  }, []);

  const setGenre = useCallback((genre: string) => {
    setFilters((prev) => ({ ...prev, genre }));
  }, []);

  const setTheme = useCallback((theme: string) => {
    setFilters((prev) => ({ ...prev, theme }));
  }, []);

  const setDeveloper = useCallback((developer: string) => {
    setFilters((prev) => ({ ...prev, developer }));
  }, []);

  const setFranchise = useCallback((franchise: string) => {
    setFilters((prev) => ({ ...prev, franchise }));
  }, []);

  const setDateFilter = useCallback((dateFilter: ShelfDateFilterValue) => {
    setFilters((prev) => ({ ...prev, dateFilter }));
  }, []);

  const setGameType = useCallback((gameType: ShelfGameTypeFilterValue) => {
    setFilters((prev) => ({ ...prev, gameType }));
  }, []);

  const setSortBy = useCallback((sortBy: ShelfSortOption) => {
    setFilters((prev) => ({ ...prev, sortBy }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters((prev) => ({
      ...DEFAULT_SHELF_FILTERS,
      sortBy: prev.sortBy,
    }));
  }, []);

  const activeFilterChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (filters.query.trim().length > 0) {
      chips.push({
        key: "query",
        label: `Busca: “${filters.query.trim()}”`,
        onClear: () => setQuery(""),
      });
    }
    if (filters.platform !== "all") {
      chips.push({
        key: "platform",
        label: `Plataforma: ${filters.platform}`,
        onClear: () => setPlatform("all"),
      });
    }
    if (filters.genre !== "all") {
      chips.push({
        key: "genre",
        label: `Gênero: ${filters.genre}`,
        onClear: () => setGenre("all"),
      });
    }
    if (filters.theme !== "all") {
      chips.push({
        key: "theme",
        label: `Tema: ${filters.theme}`,
        onClear: () => setTheme("all"),
      });
    }
    if (filters.developer !== "all") {
      chips.push({
        key: "developer",
        label: `Estúdio: ${filters.developer}`,
        onClear: () => setDeveloper("all"),
      });
    }
    if (filters.franchise !== "all") {
      const franchiseLabel =
        options.franchises.find((f) => f.value === filters.franchise)?.label ??
        filters.franchise;
      chips.push({
        key: "franchise",
        label: `Franquia: ${franchiseLabel}`,
        onClear: () => setFranchise("all"),
      });
    }
    if (filters.dateFilter !== "all") {
      chips.push({
        key: "date",
        label: `Data: ${getDateFilterLabel(filters.dateFilter)}`,
        onClear: () => setDateFilter("all"),
      });
    }
    if (filters.gameType !== "all") {
      chips.push({
        key: "type",
        label: `Tipo: ${getGameTypeFilterLabel(filters.gameType)}`,
        onClear: () => setGameType("all"),
      });
    }
    return chips;
  }, [
    filters,
    setQuery,
    setPlatform,
    setGenre,
    setTheme,
    setDeveloper,
    setFranchise,
    options.franchises,
    setDateFilter,
    setGameType,
  ]);

  const activeFilterCount = activeFilterChips.length;
  const hasActiveFilters = activeFilterCount > 0;

  return {
    filters,
    setFilters,
    setQuery,
    setPlatform,
    setGenre,
    setTheme,
    setDeveloper,
    setFranchise,
    setDateFilter,
    setGameType,
    setSortBy,
    resetFilters,
    filteredEntries,
    options,
    activeFilterChips,
    activeFilterCount,
    hasActiveFilters,
  };
}
