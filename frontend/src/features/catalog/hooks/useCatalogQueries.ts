import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import { QUERY_KEYS } from "../../../shared/api/queryKeys";
import type { CatalogGameDto } from "../../../shared/api/types";
import {
  fetchDiscoverGames,
  searchIgdbGamesLive,
} from "../../games/api/gamesApi";

export function useCatalogQueries() {
  const { apiClient, isAuthenticated } = useAuth();

  const catalogQuery = useQuery({
    queryKey: QUERY_KEYS.catalog,
    queryFn: () => apiClient.get<CatalogGameDto[]>("/api/catalog"),
    enabled: isAuthenticated,
    retry: false,
  });

  const handleSearchIgdb = useCallback(
    (q: string, signal?: AbortSignal) =>
      searchIgdbGamesLive(apiClient, q, signal),
    [apiClient]
  );

  const handleDiscoverGames = useCallback(
    () => fetchDiscoverGames(apiClient),
    [apiClient]
  );

  return {
    catalog: isAuthenticated ? (catalogQuery.data ?? []) : [],
    handleSearchIgdb,
    handleDiscoverGames,
  };
}
