import { useCallback } from "react";
import { useAuth } from "../../../app/AuthContext";
import {
  fetchDiscoverGames,
  searchIgdbGamesLive,
} from "../../games";

export function useCatalogQueries() {
  const { apiClient } = useAuth();

  const handleSearchIgdb = useCallback(
    (q: string, signal?: AbortSignal) =>
      searchIgdbGamesLive(apiClient, q, signal),
    [apiClient]
  );

  const handleDiscoverGames = useCallback(
    (signal?: AbortSignal) => fetchDiscoverGames(apiClient, signal),
    [apiClient]
  );

  return {
    handleSearchIgdb,
    handleDiscoverGames,
  };
}
