import type { ApiClient } from "./apiClient";
import type { CatalogGameDto } from "./types";

/** `/api/catalog` não envia plataformas, temas nem modos de jogo. */
export type CatalogListItemDto = Pick<CatalogGameDto, "id" | "title" | "coverUrl" | "releaseYear">;

const PAGE_SIZE = 100;

export async function fetchCatalog(
  apiClient: ApiClient,
  signal?: AbortSignal
): Promise<CatalogListItemDto[]> {
  const games: CatalogListItemDto[] = [];

  for (let page = 1; ; page++) {
    const batch = await apiClient.get<CatalogListItemDto[]>(
      `/api/catalog?page=${page}&pageSize=${PAGE_SIZE}`,
      { signal }
    );
    games.push(...batch);
    if (batch.length < PAGE_SIZE) return games;
  }
}
