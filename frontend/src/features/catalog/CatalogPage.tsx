import { useState } from "react";
import { AlertCircle, Loader2, Search, X } from "lucide-react";
import type {
  CatalogGameDto,
  CompletionTier,
  GenreDiscoverySectionDto,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../shared/api/types";
import { SEARCH_DEBOUNCE_MS } from "../../shared/lib/useDebouncedValue";
import {
  CatalogCardSkeletonGrid,
  CatalogDiscoveryView,
} from "./components/CatalogDiscoveryView";
import { CatalogGameCard } from "./components/CatalogGameCard";
import { GameDossierModal } from "./components/GameDossierModal";
import { useCatalogDiscovery } from "./hooks/useCatalogDiscovery";

export interface CatalogPageProps {
  shelf: ShelfEntryDto[];
  onAddToShelf: (payload: {
    gameId: string;
    game?: CatalogGameDto;
    platform: string;
    status: ShelfStatusSlug;
    completionYear?: number | null;
    completionTier?: CompletionTier;
    checkpointNote?: string | null;
  }) => Promise<void>;
  onSearchIgdb: (
    query: string,
    signal?: AbortSignal
  ) => Promise<CatalogGameDto[]>;
  onDiscoverGames: () => Promise<GenreDiscoverySectionDto[]>;
  searchDebounceMs?: number;
}

const QUICK_SEARCH_SUGGESTIONS = [
  "Zelda",
  "Silent Hill",
  "Persona",
  "God of War",
  "Final Fantasy",
  "Hollow Knight",
];

export function CatalogPage({
  shelf,
  onAddToShelf,
  onSearchIgdb,
  onDiscoverGames,
  searchDebounceMs = SEARCH_DEBOUNCE_MS,
}: CatalogPageProps) {
  const [inspectGame, setInspectGame] = useState<CatalogGameDto | null>(null);
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const discovery = useCatalogDiscovery({
    shelf,
    onSearchIgdb,
    onDiscoverGames,
    searchDebounceMs,
  });

  const inspectedShelfEntry = inspectGame
    ? discovery.findShelfEntry(inspectGame)
    : undefined;

  return (
    <div className="space-y-5 pb-8">
      <header className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-bold text-white shrink-0">Catálogo</h1>

          <div className="relative w-full sm:flex-1 sm:max-w-md">
            <div className="flex items-center rounded-lg border border-white/10 bg-[#111622] px-3 py-2 transition-colors focus-within:border-[#38BDF8]/60">
              {discovery.isSearching ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#38BDF8]" />
              ) : (
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
              )}
              <input
                type="search"
                aria-label="Buscar campanhas no catálogo"
                value={discovery.query}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => setIsSearchFocused(false)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setIsSearchFocused(false);
                    e.currentTarget.blur();
                  }
                }}
                onChange={(e) => discovery.setQuery(e.target.value)}
                placeholder="Buscar jogos... (ex: Zelda, Silent Hill)"
                className="ml-2.5 flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              {discovery.query.length > 0 && (
                <button
                  type="button"
                  aria-label="Limpar busca"
                  onClick={() => discovery.setQuery("")}
                  className="ml-2 rounded p-0.5 text-slate-400 hover:text-slate-100 transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {isSearchFocused && (
              <div
                role="listbox"
                aria-label="Buscas rápidas"
                className="absolute left-0 right-0 top-full z-30 mt-1.5 rounded-lg border border-white/10 bg-[#111622] p-2.5 shadow-xl shadow-black/40"
              >
                <p className="font-hud-mono mb-2 px-1 text-[10px] uppercase tracking-wider text-slate-500">
                  Buscas rápidas
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_SEARCH_SUGGESTIONS.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        discovery.setQuery(term);
                        setIsSearchFocused(false);
                      }}
                      className={`font-hud-mono rounded-md px-2.5 py-1 text-[11px] transition-colors ${
                        discovery.query.toLowerCase() === term.toLowerCase()
                          ? "bg-[#38BDF8]/15 text-[#38BDF8]"
                          : "bg-[#0B0F17] text-slate-300 hover:bg-white/[0.06] hover:text-white"
                      }`}
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {!discovery.isSearchMode && discovery.effectiveSections.length > 0 && (
          <div
            role="tablist"
            aria-label="Filtrar por gênero"
            className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <button
              type="button"
              role="tab"
              aria-selected={discovery.activeGenreSlug === "all"}
              onClick={() => discovery.setActiveGenreSlug("all")}
              className={`font-hud-mono shrink-0 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                discovery.activeGenreSlug === "all"
                  ? "bg-[#38BDF8]/15 text-[#38BDF8]"
                  : "bg-[#111622] text-slate-400 hover:bg-white/[0.06] hover:text-slate-200"
              }`}
            >
              Todos
            </button>
            {discovery.effectiveSections.map((section) => (
              <button
                key={section.slug}
                type="button"
                role="tab"
                aria-selected={discovery.activeGenreSlug === section.slug}
                onClick={() => discovery.setActiveGenreSlug(section.slug)}
                className={`font-hud-mono shrink-0 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                  discovery.activeGenreSlug === section.slug
                    ? "bg-[#38BDF8]/15 text-[#38BDF8]"
                    : "bg-[#111622] text-slate-400 hover:bg-white/[0.06] hover:text-slate-200"
                }`}
              >
                {section.name}
              </button>
            ))}
          </div>
        )}
      </header>

      {discovery.isSearchMode ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5">
            <p className="font-hud-mono text-xs text-slate-400">
              <span className="text-[#38BDF8]">
                {discovery.igdbResults.length}{" "}
                {discovery.igdbResults.length === 1 ? "jogo" : "jogos"}
              </span>{" "}
              para “{discovery.trimmedDebounced}”
            </p>

            <button
              type="button"
              onClick={() => discovery.setQuery("")}
              className="font-hud-mono text-xs text-slate-400 hover:text-[#38BDF8] transition-colors"
            >
              Limpar busca
            </button>
          </div>

          {discovery.searchError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{discovery.searchError}</span>
            </div>
          )}

          {discovery.isSearching && discovery.igdbResults.length === 0 ? (
            <CatalogCardSkeletonGrid count={12} />
          ) : discovery.igdbResults.length === 0 ? (
            discovery.searchError ? null : (
            <div className="rounded-xl bg-[#111622] p-10 text-center space-y-1.5">
              <p className="text-base font-semibold text-slate-200">
                Nenhuma campanha encontrada para “{discovery.trimmedDebounced}”
              </p>
              <p className="text-xs text-slate-400">
                Tente buscar pelo título original em inglês ou por parte do
                nome.
              </p>
            </div>
            )
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {discovery.igdbResults.map((game) => (
                <CatalogGameCard
                  key={`search-${game.igdbId}-${game.id}`}
                  game={game}
                  shelfEntry={discovery.findShelfEntry(game)}
                  onInspect={setInspectGame}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <CatalogDiscoveryView
          effectiveSections={discovery.effectiveSections}
          activeSection={discovery.activeSection}
          isDiscovering={discovery.isDiscovering}
          discoverError={discovery.discoverError}
          findShelfEntry={discovery.findShelfEntry}
          onSelectGenre={discovery.setActiveGenreSlug}
          onInspect={setInspectGame}
        />
      )}

      <GameDossierModal
        game={inspectGame}
        shelfEntry={inspectedShelfEntry}
        onClose={() => setInspectGame(null)}
        onAddToShelf={onAddToShelf}
      />
    </div>
  );
}
