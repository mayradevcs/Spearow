import { useState } from "react";
import { Link } from "react-router";
import { motion } from "motion/react";
import { AlertCircle, X } from "lucide-react";
import type {
  CatalogGameDto,
  GenreDiscoverySectionDto,
  ShelfEntryDto,
} from "../../shared/api/types";
import { SEARCH_DEBOUNCE_MS } from "../../shared/lib/useDebouncedValue";
import { CatalogGameCard } from "./components/CatalogGameCard";
import { CatalogToolbar } from "./components/CatalogToolbar";
import { GameDossierModal } from "./components/GameDossierModal";
import { CATALOG_BUTTON_CLASS, GenreShelfRow } from "./components/GenreShelfRow";
import { useCatalogActions } from "./hooks/useCatalogActions";
import { useCatalogDiscovery } from "./hooks/useCatalogDiscovery";
import { applyCatalogFilters, NO_FILTERS } from "./lib/catalogFilters";
import type { GameDossierAddPayload } from "./lib/dossierHelpers";

export interface CatalogPageProps {
  shelf: ShelfEntryDto[];
  onAddToShelf: (payload: GameDossierAddPayload) => Promise<void>;
  onSearchIgdb: (
    query: string,
    signal?: AbortSignal
  ) => Promise<CatalogGameDto[]>;
  onDiscoverGames: () => Promise<GenreDiscoverySectionDto[]>;
  searchDebounceMs?: number;
}

const ROW_CARD_CLASS = "w-[clamp(8rem,20vh,12rem)] shrink-0 snap-start";
const GRID_CLASS = "grid gap-3 grid-cols-[repeat(auto-fill,minmax(clamp(8rem,20vh,12rem),1fr))]";
export function CatalogPage({
  shelf,
  onAddToShelf,
  onSearchIgdb,
  onDiscoverGames,
  searchDebounceMs = SEARCH_DEBOUNCE_MS,
}: CatalogPageProps) {
  const [inspectGame, setInspectGame] = useState<CatalogGameDto | null>(null);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = useState("populares");
  const { notice, dismissNotice, savingId, recentIds, save, addToBacklog, undoBacklog } =
    useCatalogActions(onAddToShelf);

  const discovery = useCatalogDiscovery({
    shelf,
    onSearchIgdb,
    onDiscoverGames,
    searchDebounceMs,
  });
  const { findShelfEntry, activeGenreSlug, effectiveSections: sections } = discovery;

  const allGames = [...discovery.igdbResults, ...sections.flatMap((s) => s.games)];
  const toDiscover = (games: CatalogGameDto[]) =>
    games.filter((game) => recentIds.includes(game.id) || !findShelfEntry(game));

  const card = (game: CatalogGameDto, className?: string) => (
    <CatalogGameCard
      key={game.id}
      className={className}
      game={game}
      shelfEntry={findShelfEntry(game)}
      isSaving={savingId === game.id}
      onInspect={setInspectGame}
      onAddToBacklog={(selected) => void addToBacklog(selected)}
      onRemoveFromBacklog={(entry) => void undoBacklog(game, entry)}
    />
  );

  const isOverview = activeGenreSlug === "all";
  const seen = new Set<string>();
  const visibleSections = sections
    .filter((s) => isOverview || s.slug === activeGenreSlug)
    .map((section) => {
      const found = applyCatalogFilters(toDiscover(section.games), filters, sort);
      const games = found.filter((game) => !isOverview || !seen.has(game.id));
      games.forEach((game) => seen.add(game.id));
      return { ...section, games, total: found.length };
    })
    .filter((s) => s.games.length);

  const tabs = sections.length
    ? [
        { slug: "all", name: "Todos", total: new Set(sections.flatMap((s) => toDiscover(s.games).map((g) => g.id))).size },
        ...sections.map((s) => ({ slug: s.slug, name: s.name, total: toDiscover(s.games).length })),
      ]
    : [];
  const searching = discovery.isSearchMode;
  const searchResults = searching ? applyCatalogFilters(discovery.igdbResults, filters, sort) : [];
  const error = searching ? discovery.searchError : discovery.discoverError;
  const loading = searching
    ? discovery.isSearching && discovery.igdbResults.length === 0
    : discovery.isDiscovering;
  const empty = searching ? !searchResults.length : !visibleSections.length;
  const filtered = Object.values(filters).some((value) => value !== "all");
  const inspectedShelfEntry = inspectGame ? findShelfEntry(inspectGame) : undefined;

  return (
    <div className="space-y-3 pb-10">
      <header className="space-y-3">
        <h1 className="text-xl font-bold tracking-tight text-zinc-100 sm:text-2xl">Catálogo</h1>
        <nav aria-label="Filtrar por gênero" className="flex flex-wrap items-center gap-x-6 border-b border-white/10">
          {tabs.map((tab) => {
            const active = !searching && activeGenreSlug === tab.slug;
            return (
              <button
                key={tab.slug}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  discovery.setQuery("");
                  discovery.setActiveGenreSlug(tab.slug);
                }}
                className={`font-hud-mono relative inline-flex items-center gap-1.5 pb-2.5 pt-1 text-xs font-medium uppercase tracking-wider transition-colors ${active ? "text-white" : "text-slate-400 hover:text-slate-200"}`}
              >
                <span>{tab.name}</span>
                <span className="tabular-nums text-slate-400">({tab.total})</span>
                {active && (
                  <motion.span layoutId="catalog-active-tab" transition={{ type: "spring", stiffness: 420, damping: 32 }} className="absolute inset-x-0 -bottom-px h-[2px] bg-[#8B5CF6]" />
                )}
              </button>
            );
          })}
        </nav>
      </header>

      <CatalogToolbar
        query={discovery.query}
        isSearching={discovery.isSearching}
        onQueryChange={discovery.setQuery}
        games={allGames}
        filters={filters}
        onFiltersChange={setFilters}
        sort={sort}
        onSortChange={setSort}
      />

      {notice && (
        <p role="status" className="hud-cut-sm font-hud-mono flex flex-wrap items-center justify-between gap-3 bg-[#34D399]/10 px-3 py-2.5 text-xs text-[#6EE7B7]">
          {notice.text}
          <span className="flex items-center gap-4">
            {notice.link && <Link to={notice.link} className="underline underline-offset-4">Ver na estante</Link>}
            <button type="button" aria-label="Fechar aviso" onClick={dismissNotice}>
              <X className="h-4 w-4" />
            </button>
          </span>
        </p>
      )}

      <div key={searching ? "busca" : activeGenreSlug} className="surgir space-y-3">
        {error ? (
          <div role="alert" className="flex flex-wrap items-center gap-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
            {!searching && (
              <button type="button" onClick={discovery.retryDiscover} className={CATALOG_BUTTON_CLASS}>
                Tentar de novo
              </button>
            )}
          </div>
        ) : loading ? (
          <div role="status" aria-label="Carregando jogos" className={`${GRID_CLASS} animate-pulse motion-reduce:animate-none`}>
            {Array.from({ length: 12 }, (_, i) => (
              <div key={i} className="aspect-[3/4] rounded-lg bg-[#111622]" />
            ))}
          </div>
        ) : empty ? (
          <div className="space-y-3 py-12 text-center">
            <p className="text-sm text-zinc-300">
              {filtered
                ? "Nenhum jogo com esses filtros."
                : searching
                  ? `Nenhuma campanha encontrada para “${discovery.trimmedDebounced}”.`
                  : "Nada novo para descobrir por aqui. Use a busca."}
            </p>
            {filtered && (
              <button type="button" onClick={() => setFilters(NO_FILTERS)} className={CATALOG_BUTTON_CLASS}>
                Limpar filtros
              </button>
            )}
          </div>
        ) : searching ? (
          <div className={GRID_CLASS}>{searchResults.map((game) => card(game))}</div>
        ) : (
          visibleSections.map((section) =>
            isOverview ? (
              <GenreShelfRow key={section.slug} title={section.name} total={section.total} onSeeAll={() => discovery.setActiveGenreSlug(section.slug)}>
                {section.games.map((game) => card(game, ROW_CARD_CLASS))}
              </GenreShelfRow>
            ) : (
              <section key={section.slug} aria-label={section.name} className="space-y-4">
                {section.tagline && <p className="text-sm text-slate-300">{section.tagline}</p>}
                <div className={GRID_CLASS}>{section.games.map((game) => card(game))}</div>
              </section>
            )
          )
        )}
      </div>

      <GameDossierModal
        game={inspectGame}
        shelfEntry={inspectedShelfEntry}
        onClose={() => setInspectGame(null)}
        onAddToShelf={save}
      />
    </div>
  );
}
