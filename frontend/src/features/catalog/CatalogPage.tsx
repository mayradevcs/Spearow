import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Compass,
  Loader2,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type {
  CatalogGameDto,
  CompletionTier,
  GenreDiscoverySectionDto,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../shared/api/types";
import { useDebouncedValue } from "../../shared/lib/useDebouncedValue";
import { CatalogGameCard } from "./components/CatalogGameCard";
import { GameDossierModal } from "./components/GameDossierModal";

export interface CatalogPageProps {
  catalog: CatalogGameDto[];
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
  onRegisterReplay?: (payload: {
    userGameId: string;
    game: CatalogGameDto;
    platform: string;
    status: "jogando-agora" | "finalizados";
    completionTier?: CompletionTier;
    completedYear?: number | null;
  }) => Promise<void>;
  onUpdateShelfStatus?: (payload: {
    entry: ShelfEntryDto;
    status: ShelfStatusSlug;
    platform: string;
    completionYear: number | null;
    checkpointNote?: string | null;
  }) => Promise<void>;
  onSearchIgdb?: (query: string) => Promise<CatalogGameDto[]>;
  onDiscoverGames?: () => Promise<GenreDiscoverySectionDto[]>;
}

const QUICK_SEARCH_SUGGESTIONS = [
  "Zelda",
  "Silent Hill",
  "Persona",
  "God of War",
  "Final Fantasy",
  "Hollow Knight",
];

function groupFallbackCatalogByGenre(
  games: CatalogGameDto[]
): GenreDiscoverySectionDto[] {
  const buckets = new Map<string, CatalogGameDto[]>();

  for (const game of games) {
    const primaryGenre = game.genres[0]?.trim() || "Destaques";
    const list = buckets.get(primaryGenre) ?? [];
    list.push(game);
    buckets.set(primaryGenre, list);
  }

  return Array.from(buckets.entries()).map(([name, genreGames]) => ({
    slug: name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-"),
    name,
    tagline: "Campanhas em destaque selecionadas por gênero",
    games: genreGames,
  }));
}

interface GenreShelfRowProps {
  section: GenreDiscoverySectionDto;
  findShelfEntry: (game: CatalogGameDto) => ShelfEntryDto | undefined;
  onInspect: (game: CatalogGameDto) => void;
  onSelectGenre: (slug: string) => void;
}

function GenreShelfRow({
  section,
  findShelfEntry,
  onInspect,
  onSelectGenre,
}: GenreShelfRowProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  const scrollByAmount = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * Math.max(320, el.clientWidth * 0.78),
      behavior: "smooth",
    });
  };

  return (
    <section aria-label={`Populares em ${section.name}`} className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.08] pb-2.5">
        <div className="border-l-2 border-[#38BDF8] pl-3">
          <div className="flex items-center gap-2">
            <h2 className="font-pixel text-xl font-bold text-zinc-100">
              {section.name}
            </h2>
            <span className="font-hud-mono rounded-sm border border-white/[0.08] bg-[#0D1017] px-1.5 py-0.5 text-[10px] text-[#38BDF8]">
              {section.games.length} populares
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-0.5">{section.tagline}</p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectGenre(section.slug)}
            className="font-hud-mono rounded-sm border border-white/[0.08] bg-[#0D1017] px-2.5 py-1 text-[10px] uppercase tracking-wider text-zinc-300 hover:border-[#38BDF8]/50 hover:text-[#38BDF8] transition-colors"
          >
            Ver todos
          </button>
          <button
            type="button"
            aria-label={`Rolar ${section.name} para a esquerda`}
            onClick={() => scrollByAmount(-1)}
            className="hidden sm:inline-flex items-center justify-center rounded-sm border border-white/[0.08] bg-[#0D1017] p-1 text-zinc-400 hover:border-[#38BDF8]/50 hover:text-zinc-100 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={`Rolar ${section.name} para a direita`}
            onClick={() => scrollByAmount(1)}
            className="hidden sm:inline-flex items-center justify-center rounded-sm border border-white/[0.08] bg-[#0D1017] p-1 text-zinc-400 hover:border-[#38BDF8]/50 hover:text-zinc-100 transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory [scrollbar-width:thin] [scrollbar-color:#1e293b_transparent]"
      >
        {section.games.map((game) => (
          <CatalogGameCard
            key={`${section.slug}-${game.igdbId}-${game.id}`}
            game={game}
            shelfEntry={findShelfEntry(game)}
            onInspect={onInspect}
            className="w-[224px] sm:w-[238px] shrink-0 snap-start"
          />
        ))}
      </div>
    </section>
  );
}

export function CatalogPage({
  catalog,
  shelf,
  onAddToShelf,
  onRegisterReplay,
  onUpdateShelfStatus,
  onSearchIgdb,
  onDiscoverGames,
}: CatalogPageProps) {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 320);

  const [igdbResults, setIgdbResults] = useState<CatalogGameDto[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [discoverSections, setDiscoverSections] = useState<
    GenreDiscoverySectionDto[]
  >([]);
  const [isDiscovering, setIsDiscovering] = useState(Boolean(onDiscoverGames));
  const [discoverError, setDiscoverError] = useState<string | null>(null);
  const [activeGenreSlug, setActiveGenreSlug] = useState<string>("all");

  const [inspectGame, setInspectGame] = useState<CatalogGameDto | null>(null);

  const trimmedDebounced = debouncedQuery.trim();
  const isSearchMode = trimmedDebounced.length >= 2;

  // Carrega a visão geral de populares por gênero da IGDB ao abrir o catálogo
  useEffect(() => {
    if (!onDiscoverGames) {
      setIsDiscovering(false);
      return;
    }

    let cancelled = false;
    setIsDiscovering(true);
    setDiscoverError(null);

    onDiscoverGames()
      .then((sections) => {
        if (!cancelled) {
          setDiscoverSections(sections);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setDiscoverError(
            err instanceof Error
              ? err.message
              : "Não foi possível carregar os jogos populares do catálogo agora."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsDiscovering(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [onDiscoverGames]);

  // Busca ao vivo na IGDB quando o usuário digita 2+ caracteres
  useEffect(() => {
    if (!isSearchMode) {
      setIgdbResults([]);
      setSearchError(null);
      setIsSearching(false);
      return;
    }

    if (!onSearchIgdb) {
      const lowered = trimmedDebounced.toLowerCase();
      setIgdbResults(
        catalog.filter(
          (g) =>
            g.title.toLowerCase().includes(lowered) ||
            g.genres.some((genre) => genre.toLowerCase().includes(lowered))
        )
      );
      setSearchError(null);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    setSearchError(null);

    onSearchIgdb(trimmedDebounced)
      .then((items) => {
        if (!cancelled) {
          setIgdbResults(items);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setIgdbResults([]);
          setSearchError(
            err instanceof Error
              ? err.message
              : "Não foi possível consultar o catálogo de jogos agora."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsSearching(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isSearchMode, trimmedDebounced, onSearchIgdb, catalog]);

  const effectiveSections = useMemo(() => {
    if (discoverSections.length > 0) {
      return discoverSections;
    }
    // Se não há onDiscoverGames (ex.: teste isolado sem endpoint), agrupa o fallback por gênero
    if (!onDiscoverGames && catalog.length > 0) {
      return groupFallbackCatalogByGenre(catalog);
    }
    return [];
  }, [discoverSections, onDiscoverGames, catalog]);

  const activeSection = useMemo(
    () =>
      activeGenreSlug === "all"
        ? null
        : (effectiveSections.find((s) => s.slug === activeGenreSlug) ?? null),
    [activeGenreSlug, effectiveSections]
  );

  const findShelfEntry = (game: CatalogGameDto): ShelfEntryDto | undefined =>
    shelf.find(
      (s) =>
        s.gameId === game.id ||
        (s.igdbId !== undefined && game.igdbId > 0 && s.igdbId === game.igdbId)
    );

  const inspectedShelfEntry = inspectGame
    ? findShelfEntry(inspectGame)
    : undefined;

  return (
    <div className="space-y-6 pb-8">
      {/* Header + Barra de Busca HUD */}
      <section className="hud-panel hud-brackets rounded-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-hud-mono text-[11px] uppercase tracking-widest text-[#38BDF8]">
              [ EXPLORAR // DESCOBERTA DE CAMPANHAS ]
            </p>
            <h1 className="font-pixel mt-1 text-2xl sm:text-3xl font-bold text-zinc-100">
              Catálogo de Campanhas
            </h1>
            <p className="text-sm text-zinc-400 mt-1 max-w-2xl">
              Descubra os jogos mais populares separados por
              gênero ou busque qualquer título no catálogo com plataformas, gêneros
              e tempo médio para zerar.
            </p>
          </div>

          <span className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-[#10B981]/35 bg-[#10B981]/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#10B981]">
            <Sparkles className="h-3 w-3" />
            <span>CATÁLOGO + TIME TO BEAT</span>
          </span>
        </div>

        {/* Barra de Busca HUD */}
        <div className="space-y-2.5">
          <div className="relative flex items-center rounded-sm border border-white/[0.12] bg-[#06070A] px-3.5 py-2.5 focus-within:border-[#38BDF8]/65">
            {isSearching ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#38BDF8]" />
            ) : (
              <Search className="h-4 w-4 shrink-0 text-[#38BDF8]" />
            )}
            <input
              type="search"
              aria-label="Buscar campanhas no catálogo"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar jogos no catálogo... (ex: Zelda, Silent Hill, Persona 5, Red Dead)"
              className="ml-3 flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
            />
            {query.length > 0 && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => setQuery("")}
                className="ml-2 rounded-sm border border-white/[0.08] bg-[#0D1017] p-1 text-zinc-400 hover:text-zinc-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-500 mr-1">
              Buscas rápidas:
            </span>
            {QUICK_SEARCH_SUGGESTIONS.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setQuery(term)}
                className={`font-hud-mono rounded-sm border px-2 py-0.5 text-[10px] transition-colors ${
                  query.toLowerCase() === term.toLowerCase()
                    ? "border-[#38BDF8]/60 bg-[#38BDF8]/15 text-[#38BDF8]"
                    : "border-white/[0.08] bg-[#06070A] text-zinc-400 hover:border-[#38BDF8]/40 hover:text-zinc-200"
                }`}
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Conteúdo: Modo Busca vs Modo Descoberta por Gênero */}
      {isSearchMode ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
            <p className="font-hud-mono text-[11px] uppercase tracking-wider text-zinc-400">
              [ RESULTADOS //{" "}
              <span className="text-[#38BDF8]">
                {igdbResults.length}{" "}
                {igdbResults.length === 1 ? "jogo" : "jogos"}
              </span>{" "}
              para “{trimmedDebounced}” ]
            </p>

            <button
              type="button"
              onClick={() => setQuery("")}
              className="font-hud-mono text-[11px] text-zinc-400 hover:text-[#38BDF8]"
            >
              Voltar para populares por gênero
            </button>
          </div>

          {searchError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-sm border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{searchError}</span>
            </div>
          )}

          {isSearching && igdbResults.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="hud-panel rounded-sm overflow-hidden animate-pulse"
                >
                  <div className="aspect-[3/4] w-full bg-white/[0.04]" />
                  <div className="p-3 space-y-2">
                    <div className="h-3.5 w-3/4 bg-white/[0.06] rounded-sm" />
                    <div className="h-3 w-1/2 bg-white/[0.04] rounded-sm" />
                    <div className="h-7 w-full bg-white/[0.05] rounded-sm" />
                  </div>
                </div>
              ))}
            </div>
          ) : igdbResults.length === 0 ? (
            <div className="hud-panel hud-brackets rounded-sm p-10 text-center space-y-2">
              <p className="font-pixel text-lg font-bold text-zinc-200">
                Nenhuma campanha encontrada no catálogo para “{trimmedDebounced}”
              </p>
              <p className="text-xs text-zinc-400">
                Tente buscar pelo título original em inglês ou por parte do nome.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {igdbResults.map((game) => (
                <CatalogGameCard
                  key={`search-${game.igdbId}-${game.id}`}
                  game={game}
                  shelfEntry={findShelfEntry(game)}
                  onInspect={setInspectGame}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Barra de filtro por gênero */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-400 mr-1">
                <Compass className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span>Populares por gênero:</span>
              </span>
              <button
                type="button"
                onClick={() => setActiveGenreSlug("all")}
                className={`font-hud-mono rounded-sm border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  activeGenreSlug === "all"
                    ? "border-[#38BDF8]/70 bg-[#38BDF8]/15 text-[#38BDF8]"
                    : "border-white/[0.08] bg-[#0D1017] text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                }`}
              >
                Todos os gêneros
              </button>
              {effectiveSections.map((section) => (
                <button
                  key={section.slug}
                  type="button"
                  onClick={() => setActiveGenreSlug(section.slug)}
                  className={`font-hud-mono rounded-sm border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    activeGenreSlug === section.slug
                      ? "border-[#38BDF8]/70 bg-[#38BDF8]/15 text-[#38BDF8]"
                      : "border-white/[0.08] bg-[#0D1017] text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                  }`}
                >
                  {section.name}
                </button>
              ))}
            </div>
          </div>

          {discoverError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-sm border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{discoverError}</span>
            </div>
          )}

          {isDiscovering && effectiveSections.length === 0 ? (
            <div className="space-y-8">
              {Array.from({ length: 2 }).map((_, sectionIdx) => (
                <div key={sectionIdx} className="space-y-3">
                  <div className="h-6 w-48 rounded-sm bg-white/[0.06] animate-pulse" />
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {Array.from({ length: 4 }).map((__, cardIdx) => (
                      <div
                        key={cardIdx}
                        className="hud-panel rounded-sm overflow-hidden animate-pulse"
                      >
                        <div className="aspect-[3/4] w-full bg-white/[0.04]" />
                        <div className="p-3 space-y-2">
                          <div className="h-3.5 w-3/4 bg-white/[0.06] rounded-sm" />
                          <div className="h-3 w-1/2 bg-white/[0.04] rounded-sm" />
                          <div className="h-7 w-full bg-white/[0.05] rounded-sm" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : effectiveSections.length === 0 ? (
            <div className="hud-panel hud-brackets rounded-sm p-10 text-center space-y-2">
              <p className="font-pixel text-lg font-bold text-zinc-200">
                Catálogo em preparação
              </p>
              <p className="text-xs text-zinc-400">
                Use a barra de busca acima para encontrar qualquer campanha no
                catálogo.
              </p>
            </div>
          ) : activeSection ? (
            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.08] pb-3">
                <div className="border-l-2 border-[#38BDF8] pl-3">
                  <h2 className="font-pixel text-2xl font-bold text-zinc-100">
                    Populares em {activeSection.name}
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {activeSection.tagline}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveGenreSlug("all")}
                  className="font-hud-mono text-xs text-[#38BDF8] hover:underline"
                >
                  ← Ver todos os gêneros
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {activeSection.games.map((game) => (
                  <CatalogGameCard
                    key={`${activeSection.slug}-${game.igdbId}-${game.id}`}
                    game={game}
                    shelfEntry={findShelfEntry(game)}
                    onInspect={setInspectGame}
                  />
                ))}
              </div>
            </section>
          ) : (
            <div className="space-y-8">
              {effectiveSections.map((section) => (
                <GenreShelfRow
                  key={section.slug}
                  section={section}
                  findShelfEntry={findShelfEntry}
                  onInspect={setInspectGame}
                  onSelectGenre={setActiveGenreSlug}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal HUD de Dossiê Completo + Adição à Estante */}
      <GameDossierModal
        game={inspectGame}
        shelfEntry={inspectedShelfEntry}
        onClose={() => setInspectGame(null)}
        onAddToShelf={onAddToShelf}
        onRegisterReplay={onRegisterReplay}
        onUpdateShelfStatus={onUpdateShelfStatus}
      />
    </div>
  );
}
