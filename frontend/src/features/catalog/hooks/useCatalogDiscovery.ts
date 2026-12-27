import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { isAbortError } from "../../../shared/api/apiClient";
import { QUERY_KEYS } from "../../../shared/api/queryKeys";
import type {
  CatalogGameDto,
  GenreDiscoverySectionDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import {
  MIN_SEARCH_QUERY_LENGTH,
  SEARCH_DEBOUNCE_MS,
  useDebouncedValue,
} from "../../../shared/lib/useDebouncedValue";

export interface UseCatalogDiscoveryParams {
  shelf: ShelfEntryDto[];
  onSearchIgdb: (
    query: string,
    signal?: AbortSignal
  ) => Promise<CatalogGameDto[]>;
  onDiscoverGames: (signal?: AbortSignal) => Promise<GenreDiscoverySectionDto[]>;
  searchDebounceMs?: number;
}

export function useCatalogDiscovery({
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

  const discoverQuery = useQuery({
    queryKey: QUERY_KEYS.discoverGames,
    queryFn: ({ signal }) => onDiscoverGames(signal),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const discoverSections = useMemo(() => discoverQuery.data ?? [], [discoverQuery.data]);
  const isDiscovering = discoverQuery.isPending;
  const discoverError = discoverQuery.isError
    ? discoverQuery.error instanceof Error
      ? discoverQuery.error.message
      : "Não foi possível carregar os jogos populares do catálogo agora."
    : null;
  const [activeGenreSlug, setActiveGenreSlug] = useState<string>("all");

  const trimmedDebounced = debouncedQuery.trim();
  const isSearchMode = trimmedDebounced.length >= MIN_SEARCH_QUERY_LENGTH;

  useEffect(() => {
    if (!isSearchMode) {
      setIgdbResults([]);
      setSearchError(null);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);
    setSearchError(null);
    // Os resultados do termo anterior não podem aparecer sob o novo.
    setIgdbResults([]);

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
  }, [isSearchMode, trimmedDebounced, onSearchIgdb]);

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
    effectiveSections: discoverSections,
    activeGenreSlug,
    setActiveGenreSlug,
    isDiscovering,
    discoverError,
    retryDiscover: () => void discoverQuery.refetch(),
    findShelfEntry,
  };
}
