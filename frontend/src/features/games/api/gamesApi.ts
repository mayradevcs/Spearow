import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import type { ApiClient } from "../../../shared/api/apiClient";
import { mockCatalogGames } from "../../../shared/api/mockData";
import type { CatalogGameDto } from "../../../shared/api/types";

export function filterMockCatalog(query: string): CatalogGameDto[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return mockCatalogGames;
  }

  return mockCatalogGames.filter(
    (game) =>
      game.title.toLowerCase().includes(normalized) ||
      game.genres.some((genre) => genre.toLowerCase().includes(normalized))
  );
}

export async function searchGamesRequest(
  apiClient: ApiClient,
  query: string
): Promise<CatalogGameDto[]> {
  const trimmed = query.trim();
  if (!trimmed) {
    return mockCatalogGames;
  }

  try {
    return await apiClient.get<CatalogGameDto[]>(
      `/api/games/search?q=${encodeURIComponent(trimmed)}`
    );
  } catch {
    return filterMockCatalog(trimmed);
  }
}

export function useGameSearchQuery(debouncedQuery: string, enabled: boolean) {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: ["games", "search", debouncedQuery.trim()],
    queryFn: () => searchGamesRequest(apiClient, debouncedQuery),
    enabled,
    placeholderData: (prev) => prev,
  });
}
