import { AnimatePresence, motion } from "motion/react";
import {
  Building2,
  Calendar,
  Layers,
  Monitor,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Tags,
  X,
} from "lucide-react";
import type { ActiveFilterChip } from "../hooks/useShelfFilters";
import {
  getDateFilterLabel,
  getGameTypeFilterLabel,
  type FilterOptionGroup,
  type FilterOptionItem,
  type ShelfDateFilterValue,
  type ShelfFilterState,
  type ShelfGameTypeFilterValue,
} from "../lib/shelfFilterTypes";
import { ShelfFilterDropdown } from "./ShelfFilterDropdown";

export interface ShelfFilterRowProps {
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
  filtersExpanded: boolean;
  onPlatformChange: (v: string) => void;
  onGenreChange: (v: string) => void;
  onThemeChange: (v: string) => void;
  onDeveloperChange: (v: string) => void;
  onFranchiseChange: (v: string) => void;
  onDateFilterChange: (v: ShelfDateFilterValue) => void;
  onGameTypeChange: (v: ShelfGameTypeFilterValue) => void;
  onResetAllFilters: () => void;
}

export function ShelfFilterRow({
  filters,
  options,
  activeFilterChips,
  hasActiveFilters,
  filtersExpanded,
  onPlatformChange,
  onGenreChange,
  onThemeChange,
  onDeveloperChange,
  onFranchiseChange,
  onDateFilterChange,
  onGameTypeChange,
  onResetAllFilters,
}: ShelfFilterRowProps) {
  return (
    <>
      {filtersExpanded && (
        <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-2.5">
          {options.platforms.length > 0 && (
            <ShelfFilterDropdown
              label="Filtrar por plataforma"
              activeLabel={
                filters.platform === "all" ? "Plataforma" : filters.platform
              }
              value={filters.platform}
              icon={Monitor}
              allLabel="Todas as plataformas"
              options={options.platforms}
              onChange={onPlatformChange}
            />
          )}

          <ShelfFilterDropdown
            label="Filtrar por gênero"
            activeLabel={filters.genre === "all" ? "Gênero" : filters.genre}
            value={filters.genre}
            icon={Tags}
            allLabel="Todos os gêneros"
            options={options.genres}
            onChange={onGenreChange}
          />

          {options.themes.length > 0 && (
            <ShelfFilterDropdown
              label="Filtrar por tema"
              activeLabel={filters.theme === "all" ? "Tema" : filters.theme}
              value={filters.theme}
              icon={Sparkles}
              allLabel="Todos os temas"
              options={options.themes}
              onChange={onThemeChange}
            />
          )}

          {options.developers.length > 0 && (
            <ShelfFilterDropdown
              label="Filtrar por estúdio"
              activeLabel={
                filters.developer === "all" ? "Estúdio" : filters.developer
              }
              value={filters.developer}
              icon={Building2}
              allLabel="Todos os estúdios"
              options={options.developers}
              onChange={onDeveloperChange}
            />
          )}

          {options.franchises.length > 0 && (
            <ShelfFilterDropdown
              label="Filtrar por franquia"
              activeLabel={
                filters.franchise === "all"
                  ? "Franquia"
                  : (options.franchises.find((f) => f.value === filters.franchise)?.label ??
                      filters.franchise)
              }
              value={filters.franchise}
              icon={Layers}
              allLabel="Todas as franquias"
              options={options.franchises}
              onChange={onFranchiseChange}
            />
          )}

          <ShelfFilterDropdown
            label="Filtrar por data"
            activeLabel={getDateFilterLabel(filters.dateFilter)}
            value={filters.dateFilter}
            icon={Calendar}
            allLabel="Todas as datas"
            groups={options.dateGroups}
            onChange={(next) =>
              onDateFilterChange(next as ShelfDateFilterValue)
            }
          />

          <ShelfFilterDropdown
            label="Filtrar por tipo de jogo"
            activeLabel={getGameTypeFilterLabel(filters.gameType)}
            value={filters.gameType}
            icon={SlidersHorizontal}
            allLabel="Todos os tipos"
            groups={options.gameTypeGroups}
            onChange={(next) =>
              onGameTypeChange(next as ShelfGameTypeFilterValue)
            }
          />
        </div>
      )}

      <AnimatePresence initial={false}>
        {hasActiveFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {activeFilterChips.map((chip) => (
                  <motion.button
                    key={chip.key}
                    type="button"
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.92 }}
                    onClick={chip.onClear}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-2 py-0.5 text-[11px] font-medium text-[#BAE6FD] transition-colors hover:border-[#38BDF8]/65 hover:text-white"
                  >
                    <span>{chip.label}</span>
                    <X className="h-3 w-3 opacity-80" />
                  </motion.button>
                ))}
              </div>

              <button
                type="button"
                onClick={onResetAllFilters}
                className="font-hud-mono inline-flex items-center gap-1 text-[11px] text-zinc-400 transition-colors hover:text-[#38BDF8]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Limpar filtros</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
