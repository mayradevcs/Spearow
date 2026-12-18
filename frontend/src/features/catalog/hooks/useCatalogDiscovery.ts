import { useCallback, useEffect, useMemo, useState } from "react";
import { isAbortError } from "../../../shared/api/apiClient";
import type {
  CatalogGameDto,
  GenreDiscoverySectionDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { slugifyText } from "../../../shared/lib/formatters";
import {
  MIN_SEARCH_QUERY_LENGTH,
  SEARCH_DEBOUNCE_MS,
  useDebouncedValue,
} from "../../../shared/lib/useDebouncedValue";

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
    slug: slugifyText(name, "destaques"),
    name,
    tagline: "Campanhas em destaque selecionadas por gênero",
    games: genreGames,
  }));
}

export interface UseCatalogDiscoveryParams {
  catalog: CatalogGameDto[];
  shelf: ShelfEntryDto[];
  onSearchIgdb?: (
    query: string,
    signal?: AbortSignal
  ) => Promise<CatalogGameDto[]>;
  onDiscoverGames?: () => Promise<GenreDiscoverySectionDto[]>;
  searchDebounceMs?: number;
}

export function useCatalogDiscovery({
  catalog,
  shelf,
  onSearchIgdb,
  onDiscoverGames,
  searchDebounceMs = SEARCH_DEBOUNCE_MS,
}: UseCatalogDiscoveryParams) {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, searchDebounceMs);

  const [igdbResults, setIgdbResults] = useState<CatalogGameDto[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [discoverSections, setDiscoverSections] = useState<
    GenreDiscoverySectionDto[]
  >([]);
  const [isDiscovering, setIsDiscovering] = useState(Boolean(onDiscoverGames));
  const [discoverError, setDiscoverError] = useState<string | null>(null);
  const [activeGenreSlug, setActiveGenreSlug] = useState<string>("all");

  const trimmedDebounced = debouncedQuery.trim();
  const isSearchMode = trimmedDebounced.length >= MIN_SEARCH_QUERY_LENGTH;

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
        if (!cancelled) setDiscoverSections(sections);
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
        if (!cancelled) setIsDiscovering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [onDiscoverGames]);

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

    const controller = new AbortController();
    setIsSearching(true);
    setSearchError(null);

    onSearchIgdb(trimmedDebounced, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setIgdbResults(items);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) return;
        setIgdbResults([]);
        setSearchError(
          err instanceof Error
            ? err.message
            : "Não foi possível consultar o catálogo de jogos agora."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsSearching(false);
      });

    return () => {
      controller.abort();
    };
  }, [isSearchMode, trimmedDebounced, onSearchIgdb, catalog]);

  const effectiveSections = useMemo(() => {
    if (discoverSections.length > 0) return discoverSections;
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

  const findShelfEntry = useCallback(
    (game: CatalogGameDto): ShelfEntryDto | undefined =>
      shelf.find(
        (s) =>
          s.gameId === game.id ||
          (s.igdbId !== undefined && game.igdbId > 0 && s.igdbId === game.igdbId)
      ),
    [shelf]
  );

  return {
    query,
    setQuery,
    trimmedDebounced,
    isSearchMode,
    igdbResults,
    isSearching,
    searchError,
    effectiveSections,
    activeSection,
    activeGenreSlug,
    setActiveGenreSlug,
    isDiscovering,
    discoverError,
    findShelfEntry,
  };
}
