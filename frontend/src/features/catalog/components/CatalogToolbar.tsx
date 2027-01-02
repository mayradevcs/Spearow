import { useState } from "react";
import { ArrowUpDown, Calendar, Clock, Loader2, Monitor, Search, Users, X } from "lucide-react";
import type { CatalogGameDto } from "../../../shared/api/types";
import { ShelfFilterDropdown } from "../../../shared/ui/ShelfFilterDropdown";
import { DURATIONS, MODES, SORTS, type CatalogFilters } from "../lib/catalogFilters";

const QUICK_SEARCH_SUGGESTIONS = ["Zelda", "God of War", "It Takes Two", "Hollow Knight"];

const toOptions = (values: (string | number)[]) =>
  [...new Set(values.map(String))].map((value) => ({ value, label: value }));

interface CatalogToolbarProps {
  query: string;
  isSearching: boolean;
  onQueryChange: (query: string) => void;
  games: CatalogGameDto[];
  filters: CatalogFilters;
  onFiltersChange: (filters: CatalogFilters) => void;
  sort: string;
  onSortChange: (sort: string) => void;
}

export function CatalogToolbar({
  query,
  isSearching,
  onQueryChange,
  games,
  filters,
  onFiltersChange,
  sort,
  onSortChange,
}: CatalogToolbarProps) {
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const duration = DURATIONS.find((d) => d.value === filters.duration);
  const setFilter = (key: keyof CatalogFilters) => (value: string) =>
    onFiltersChange({ ...filters, [key]: value });

  return (
    <div className="relative z-20 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
      <div
        className="relative lg:flex-1"
        onFocus={() => setIsSearchFocused(true)}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setIsSearchFocused(false)}
      >
        <label className="flex items-center rounded-lg border border-white/10 bg-[#111622] px-3 py-1.5 focus-within:border-[#38BDF8]/55">
          {isSearching ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#38BDF8]" />
          ) : (
            <Search className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
          )}
          <input
            type="search"
            aria-label="Buscar campanhas no catálogo"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") e.currentTarget.blur();
            }}
            placeholder="Buscar por título..."
            className="ml-2.5 w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button type="button" aria-label="Limpar busca" onClick={() => onQueryChange("")} className="ml-1.5 p-0.5 text-zinc-500 hover:text-zinc-200">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </label>
        {isSearchFocused && !query && (
          <div role="listbox" aria-label="Buscas rápidas" className="hud-cut-sm absolute left-0 right-0 top-full z-30 mt-2 bg-white/20 p-px">
            <div className="hud-cut-sm flex flex-wrap gap-x-5 bg-[#0B0F17] px-3 py-1">
              {QUICK_SEARCH_SUGGESTIONS.map((term) => (
                <button
                  key={term}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onQueryChange(term)}
                  className="font-hud-mono py-2.5 text-xs text-zinc-300 hover:text-white"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ShelfFilterDropdown label="Plataforma" activeLabel={filters.platform === "all" ? "Plataforma" : filters.platform} value={filters.platform} icon={Monitor} allLabel="Todas" options={toOptions(games.flatMap((g) => g.officialPlatforms).sort())} onChange={setFilter("platform")} />
        <ShelfFilterDropdown label="Ano de lançamento" activeLabel={filters.year === "all" ? "Ano" : filters.year} value={filters.year} icon={Calendar} options={toOptions(games.map((g) => g.releaseYear).filter(Boolean).sort((a, b) => b - a))} onChange={setFilter("year")} />
        <ShelfFilterDropdown label="Duração" activeLabel={duration?.label ?? "Duração"} value={filters.duration} icon={Clock} allLabel="Qualquer duração" options={DURATIONS} onChange={setFilter("duration")} />
        <ShelfFilterDropdown label="Modo de jogo" activeLabel={MODES.find((m) => m.value === filters.mode)?.label ?? "Modo"} value={filters.mode} icon={Users} options={MODES} onChange={setFilter("mode")} />
        <ShelfFilterDropdown label="Ordenar" activeLabel={SORTS.find((s) => s.value === sort)!.label} value={sort} icon={ArrowUpDown} options={SORTS} showAllOption={false} align="right" onChange={onSortChange} />
      </div>
    </div>
  );
}
