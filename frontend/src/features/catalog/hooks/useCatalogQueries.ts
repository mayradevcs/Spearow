import { useCallback } from "react";
import { useAuth } from "../../../app/AuthContext";
import {
  fetchDiscoverGames,
  searchIgdbGamesLive,
} from "../../games/api/gamesApi";

export function useCatalogQueries() {
  const { apiClient } = useAuth();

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
    handleSearchIgdb,
    handleDiscoverGames,
  };
}
