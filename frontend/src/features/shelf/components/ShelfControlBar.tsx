import { motion } from "motion/react";
import {
  ArrowUpDown,
  Layers,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { ActiveFilterChip } from "../hooks/useShelfFilters";
import {
  getSortLabel,
  SHELF_SORT_OPTIONS,
  type FilterOptionGroup,
  type FilterOptionItem,
  type ShelfDateFilterValue,
  type ShelfFilterState,
  type ShelfGameTypeFilterValue,
  type ShelfSortOption,
} from "../lib/shelfFilterTypes";
import type { ShelfViewMode } from "./ShelfCampaignCard";
import { ShelfFilterDropdown } from "./ShelfFilterDropdown";
import { ShelfFilterRow } from "./ShelfFilterRow";

export interface ShelfControlBarProps {
  filters: ShelfFilterState;
  options: {
    platforms: FilterOptionItem[];
    genres: FilterOptionItem[];
    themes: FilterOptionItem[];
    developers: FilterOptionItem[];
    franchises: FilterOptionItem[];
    dateGroups: FilterOptionGroup[];
    gameTypeGroups: FilterOptionGroup[];
  };
  activeFilterChips: ActiveFilterChip[];
  hasActiveFilters: boolean;
  filteredCount: number;
  filtersExpanded: boolean;
  onToggleFiltersExpanded: () => void;
  isBulkEditing: boolean;
  onToggleBulkMode: () => void;
  viewMode: ShelfViewMode;
  onChangeViewMode: (mode: ShelfViewMode) => void;
  onQueryChange: (q: string) => void;
  onPlatformChange: (v: string) => void;
  onGenreChange: (v: string) => void;
  onThemeChange: (v: string) => void;
  onDeveloperChange: (v: string) => void;
  onFranchiseChange: (v: string) => void;
  onDateFilterChange: (v: ShelfDateFilterValue) => void;
  onGameTypeChange: (v: ShelfGameTypeFilterValue) => void;
  onSortByChange: (v: ShelfSortOption) => void;
  onResetAllFilters: () => void;
}

export function ShelfControlBar({
  filters,
  options,
  activeFilterChips,
  hasActiveFilters,
  filteredCount,
  filtersExpanded,
  onToggleFiltersExpanded,
  isBulkEditing,
  onToggleBulkMode,
  viewMode,
  onChangeViewMode,
  onQueryChange,
  onPlatformChange,
  onGenreChange,
  onThemeChange,
  onDeveloperChange,
  onFranchiseChange,
  onDateFilterChange,
  onGameTypeChange,
  onSortByChange,
  onResetAllFilters,
}: ShelfControlBarProps) {
  return (
    <section
      aria-label="Filtros e organização da estante"
      className="relative z-20 space-y-2.5"
    >
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex flex-1 items-center rounded-lg border border-white/10 bg-[#111622] px-3 py-1.5 transition-colors focus-within:border-[#38BDF8]/55 lg:max-w-sm">
          <Search className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
          <input
            type="search"
            aria-label="Buscar jogos na estante"
            value={filters.query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Buscar por título..."
            className="ml-2.5 w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          {filters.query.length > 0 && (
            <button
              type="button"
              aria-label="Limpar busca"
              onClick={() => onQueryChange("")}
              className="ml-1.5 rounded p-0.5 text-zinc-500 transition-colors hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-expanded={filtersExpanded}
            onClick={onToggleFiltersExpanded}
            className={`font-hud-mono inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
              filtersExpanded
                ? "border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#BAE6FD]"
                : "border-white/10 bg-[#111622] text-zinc-300 hover:text-white"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>Filtros</span>
          </button>

          <ShelfFilterDropdown
            label="Ordenar estante"
            activeLabel={getSortLabel(filters.sortBy)}
            value={filters.sortBy}
            icon={ArrowUpDown}
            options={SHELF_SORT_OPTIONS}
            showAllOption={false}
            align="right"
            onChange={(next) => onSortByChange(next as ShelfSortOption)}
          />

          {filteredCount > 0 && (
            <button
              type="button"
              aria-pressed={isBulkEditing}
              onClick={onToggleBulkMode}
              className={`font-hud-mono inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                isBulkEditing
                  ? "border-[#38BDF8]/65 bg-[#38BDF8]/20 text-white"
                  : "border-white/10 bg-[#111622] text-zinc-300 hover:border-[#38BDF8]/50 hover:text-white"
              }`}
            >
              <Layers className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>
                {isBulkEditing ? "Sair da edição" : "Editar em massa"}
              </span>
            </button>
          )}

          <div
            role="group"
            aria-label="Modo de visualização"
            className="inline-flex items-center rounded-lg border border-white/10 bg-[#111622] p-0.5"
          >
            {(
              [
                { mode: "grid", label: "Visualização em galeria", Icon: LayoutGrid },
                { mode: "list", label: "Visualização em lista", Icon: List },
              ] as const
            ).map(({ mode, label, Icon }) => (
              <button
                key={mode}
                type="button"
                aria-label={label}
                aria-pressed={viewMode === mode}
                onClick={() => onChangeViewMode(mode)}
                className={`relative rounded-md p-1.5 transition-colors ${
                  viewMode === mode
                    ? "text-[#38BDF8]"
                    : "text-zinc-500 hover:text-zinc-200"
                }`}
              >
                {viewMode === mode && (
                  <motion.span
                    layoutId="shelf-view-mode"
                    transition={{ type: "spring", stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-md border border-[#38BDF8]/35 bg-[#38BDF8]/15"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <ShelfFilterRow
        filters={filters}
        options={options}
        activeFilterChips={activeFilterChips}
        hasActiveFilters={hasActiveFilters}
        filtersExpanded={filtersExpanded}
        onPlatformChange={onPlatformChange}
        onGenreChange={onGenreChange}
        onThemeChange={onThemeChange}
        onDeveloperChange={onDeveloperChange}
        onFranchiseChange={onFranchiseChange}
        onDateFilterChange={onDateFilterChange}
        onGameTypeChange={onGameTypeChange}
        onResetAllFilters={onResetAllFilters}
      />
    </section>
  );
}
