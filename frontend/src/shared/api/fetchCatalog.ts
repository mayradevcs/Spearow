import type { ApiClient } from "./apiClient";
import type { CatalogGameDto } from "./types";

const PAGE_SIZE = 100;

export async function fetchCatalog(
  apiClient: ApiClient,
  signal?: AbortSignal
): Promise<CatalogGameDto[]> {
  const games: CatalogGameDto[] = [];

  for (let page = 1; ; page++) {
    const batch = await apiClient.get<CatalogGameDto[]>(
      `/api/catalog?page=${page}&pageSize=${PAGE_SIZE}`,
      { signal }
    );
    games.push(...batch);
    if (batch.length < PAGE_SIZE) return games;
  }
}
