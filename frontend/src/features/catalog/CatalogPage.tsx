import { useState } from "react";
import { Link } from "react-router";
import { motion } from "motion/react";
import { AlertCircle, ArrowUpDown, Calendar, Clock, Loader2, Monitor, Search, Users, X } from "lucide-react";
import { useAuth } from "../../app/AuthContext";
import type {
  CatalogGameDto,
  GenreDiscoverySectionDto,
  ShelfEntryDto,
} from "../../shared/api/types";
import { SHELF_STATUS_LABELS } from "../../shared/constants/shelfStatus";
import { useAutoDismiss } from "../../shared/lib/useAutoDismiss";
import { SEARCH_DEBOUNCE_MS } from "../../shared/lib/useDebouncedValue";
import { ShelfFilterDropdown } from "../../shared/ui/ShelfFilterDropdown";
import { CatalogGameCard } from "./components/CatalogGameCard";
import { GameDossierModal } from "./components/GameDossierModal";
import { CATALOG_BUTTON_CLASS, GenreShelfRow } from "./components/GenreShelfRow";
import { useCatalogDiscovery } from "./hooks/useCatalogDiscovery";
import { useRemoveFromBacklog } from "./hooks/useRemoveFromBacklog";
import { buildShelfLinkTo, isCooperative, type GameDossierAddPayload } from "./lib/dossierHelpers";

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

const QUICK_SEARCH_SUGGESTIONS = ["Zelda", "God of War", "It Takes Two", "Hollow Knight"];
/** A capa acompanha a altura da tela, para caber mais de uma fileira no notebook. */
const ROW_CARD_CLASS = "w-[clamp(8rem,20vh,12rem)] shrink-0 snap-start";
const GRID_CLASS = "grid gap-3 grid-cols-[repeat(auto-fill,minmax(clamp(8rem,20vh,12rem),1fr))]";
/** Mesmos cortes de duração do Quero Jogar da estante, em horas de história. */
const DURATIONS = [
  { value: "curtos", label: "Curtos (até 12h)", fits: (hours: number) => hours <= 12 },
  { value: "medios", label: "Médios (12h a 40h)", fits: (hours: number) => hours > 12 && hours <= 40 },
  { value: "longos", label: "Longos (40h+)", fits: (hours: number) => hours > 40 },
];
const MODES = [
  { value: "solo", label: "Só um jogador" },
  { value: "coop", label: "Cooperativo" },
];
const SORTS = [
  { value: "populares", label: "Mais populares" },
  { value: "novos", label: "Mais recentes" },
  { value: "curtos", label: "Mais curtos" },
];
const NO_FILTERS = { platform: "all", year: "all", duration: "all", mode: "all" };

const toOptions = (values: (string | number)[]) =>
  [...new Set(values.map(String))].map((value) => ({ value, label: value }));

export function CatalogPage({
  shelf,
  onAddToShelf,
  onSearchIgdb,
  onDiscoverGames,
  searchDebounceMs = SEARCH_DEBOUNCE_MS,
}: CatalogPageProps) {
  const { isAuthenticated } = useAuth();
  const removeFromBacklog = useRemoveFromBacklog();
  const [inspectGame, setInspectGame] = useState<CatalogGameDto | null>(null);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = useState("populares");
  const [notice, setNotice] = useState<{ text: string; link?: string } | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  // Salvos nesta visita: ficam à vista, marcados, até a pessoa sair da tela.
  const [recentIds, setRecentIds] = useState<string[]>([]);

  const discovery = useCatalogDiscovery({
    shelf,
    onSearchIgdb,
    onDiscoverGames,
    searchDebounceMs,
  });
  const { findShelfEntry, activeGenreSlug, effectiveSections: sections } = discovery;

  useAutoDismiss(notice, () => setNotice(null));

  const allGames = [...discovery.igdbResults, ...sections.flatMap((s) => s.games)];
  // Fileiras e abas servem para descobrir: o que já está na estante só aparece na busca.
  const toDiscover = (games: CatalogGameDto[]) =>
    games.filter((game) => recentIds.includes(game.id) || !findShelfEntry(game));

  const duration = DURATIONS.find((d) => d.value === filters.duration);
  const applyFilters = (games: CatalogGameDto[]) => {
    const list = games.filter(
      (game) =>
        (filters.platform === "all" || game.officialPlatforms.includes(filters.platform)) &&
        (filters.year === "all" || String(game.releaseYear) === filters.year) &&
        // Sem estimativa de tempo, o jogo não entra em nenhuma faixa.
        (!duration || Boolean(game.mainStoryMinutes && duration.fits(game.mainStoryMinutes / 60))) &&
        (filters.mode === "all" || isCooperative(game) === (filters.mode === "coop"))
    );
    if (sort === "novos") return [...list].sort((a, b) => b.releaseYear - a.releaseYear);
    if (sort === "curtos") {
      return [...list].sort((a, b) => (a.mainStoryMinutes ?? Infinity) - (b.mainStoryMinutes ?? Infinity));
    }
    return list;
  };

  const save = async (payload: GameDossierAddPayload) => {
    await onAddToShelf(payload);
    setRecentIds((current) => [...current, payload.game.id]);
    setNotice({
      text: `${payload.game.title} entrou em ${SHELF_STATUS_LABELS[payload.status]}`,
      link: buildShelfLinkTo(payload.game),
    });
  };

  const addToBacklog = async (game: CatalogGameDto) => {
    const payload = { gameId: game.id, game, platform: "", status: "quero-jogar" as const };
    // Sem conta, quem responde é o pedido de cadastro.
    if (!isAuthenticated) return onAddToShelf(payload);
    setSavingId(game.id);
    try {
      await save(payload);
    } catch {
      setNotice({ text: `Não foi possível salvar ${game.title}. Tente de novo.` });
    } finally {
      setSavingId(null);
    }
  };

  const undoBacklog = async (game: CatalogGameDto, entry: ShelfEntryDto) => {
    setSavingId(game.id);
    try {
      await removeFromBacklog(entry);
      setNotice({ text: `${game.title} saiu de Quero Jogar` });
    } catch {
      setNotice({ text: `Não foi possível tirar ${game.title}. Tente de novo.` });
    } finally {
      setSavingId(null);
    }
  };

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

  // Na visão geral, um jogo aparece só na primeira seção em que entra.
  const isOverview = activeGenreSlug === "all";
  const seen = new Set<string>();
  const visibleSections = sections
    .filter((s) => isOverview || s.slug === activeGenreSlug)
    .map((section) => {
      const found = applyFilters(toDiscover(section.games));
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
  const searchResults = searching ? applyFilters(discovery.igdbResults) : [];
  const error = searching ? discovery.searchError : discovery.discoverError;
  const loading = searching
    ? discovery.isSearching && discovery.igdbResults.length === 0
    : discovery.isDiscovering;
  const empty = searching ? !searchResults.length : !visibleSections.length;
  const filtered = Object.values(filters).some((value) => value !== "all");
  const setFilter = (key: keyof typeof NO_FILTERS) => (value: string) =>
    setFilters((current) => ({ ...current, [key]: value }));
  const inspectedShelfEntry = inspectGame ? findShelfEntry(inspectGame) : undefined;

  return (
    <div className="space-y-3 pb-10">
      {/* Mesmo topo da estante: título, abas com a linha roxa, busca à esquerda e filtros à direita. */}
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

      <div className="relative z-20 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="relative lg:flex-1"
          onFocus={() => setIsSearchFocused(true)}
          onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setIsSearchFocused(false)}
        >
          <label className="flex items-center rounded-lg border border-white/10 bg-[#111622] px-3 py-1.5 focus-within:border-[#38BDF8]/55">
            {discovery.isSearching ? (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#38BDF8]" />
            ) : (
              <Search className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
            )}
            <input
              type="search"
              aria-label="Buscar campanhas no catálogo"
              value={discovery.query}
              onChange={(e) => discovery.setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") e.currentTarget.blur();
              }}
              placeholder="Buscar por título..."
              className="ml-2.5 w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {discovery.query && (
              <button type="button" aria-label="Limpar busca" onClick={() => discovery.setQuery("")} className="ml-1.5 p-0.5 text-zinc-500 hover:text-zinc-200">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </label>
          {/* Só antes de digitar, para nunca cobrir os resultados. */}
          {isSearchFocused && !discovery.query && (
            <div role="listbox" aria-label="Buscas rápidas" className="hud-cut-sm absolute left-0 right-0 top-full z-30 mt-2 bg-white/20 p-px">
              <div className="hud-cut-sm flex flex-wrap gap-x-5 bg-[#0B0F17] px-3 py-1">
                {QUICK_SEARCH_SUGGESTIONS.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => discovery.setQuery(term)}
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
          <ShelfFilterDropdown label="Plataforma" activeLabel={filters.platform === "all" ? "Plataforma" : filters.platform} value={filters.platform} icon={Monitor} allLabel="Todas" options={toOptions(allGames.flatMap((g) => g.officialPlatforms).sort())} onChange={setFilter("platform")} />
          <ShelfFilterDropdown label="Ano de lançamento" activeLabel={filters.year === "all" ? "Ano" : filters.year} value={filters.year} icon={Calendar} options={toOptions(allGames.map((g) => g.releaseYear).filter(Boolean).sort((a, b) => b - a))} onChange={setFilter("year")} />
          <ShelfFilterDropdown label="Duração" activeLabel={duration?.label ?? "Duração"} value={filters.duration} icon={Clock} allLabel="Qualquer duração" options={DURATIONS} onChange={setFilter("duration")} />
          <ShelfFilterDropdown label="Modo de jogo" activeLabel={MODES.find((m) => m.value === filters.mode)?.label ?? "Modo"} value={filters.mode} icon={Users} options={MODES} onChange={setFilter("mode")} />
          <ShelfFilterDropdown label="Ordenar" activeLabel={SORTS.find((s) => s.value === sort)!.label} value={sort} icon={ArrowUpDown} options={SORTS} showAllOption={false} align="right" onChange={setSort} />
        </div>
      </div>

      {notice && (
        <p role="status" className="hud-cut-sm font-hud-mono flex flex-wrap items-center justify-between gap-3 bg-[#34D399]/10 px-3 py-2.5 text-xs text-[#6EE7B7]">
          {notice.text}
          <span className="flex items-center gap-4">
            {notice.link && <Link to={notice.link} className="underline underline-offset-4">Ver na estante</Link>}
            <button type="button" aria-label="Fechar aviso" onClick={() => setNotice(null)}>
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
          // Silhuetas no formato das capas: a página não pula quando os jogos chegam.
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
