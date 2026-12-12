import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import type { ApiClient } from "../../../shared/api/apiClient";
import { mockCatalogGames } from "../../../shared/api/mockData";
import type {
  CatalogGameDto,
  GenreDiscoverySectionDto,
} from "../../../shared/api/types";

interface RawSearchGameItem {
  id?: string;
  igdbId: number;
  title: string;
  slug?: string;
  coverUrl?: string | null;
  releaseYear?: number | null;
  genres?: string[] | null;
  platforms?: string[] | null;
  officialPlatforms?: string[] | null;
  availableShelfPlatforms?: string[] | null;
  timeToBeatHastilyMinutes?: number | null;
  timeToBeatNormallyMinutes?: number | null;
  timeToBeatCompletelyMinutes?: number | null;
  summary?: string | null;
  developer?: string | null;
}

interface RawGenreDiscoverySection {
  slug: string;
  name: string;
  tagline: string;
  games?: RawSearchGameItem[];
}

type SearchGamesApiResponse =
  | CatalogGameDto[]
  | { items?: RawSearchGameItem[] };

type DiscoverGamesApiResponse =
  | RawGenreDiscoverySection[]
  | { sections?: RawGenreDiscoverySection[] };

export function normalizeGameItem(item: RawSearchGameItem): CatalogGameDto {
  const rawPlatforms = item.officialPlatforms ?? item.platforms ?? [];
  const officialPlatforms = rawPlatforms.filter(
    (p): p is string => typeof p === "string" && p.trim().length > 0
  );

  const availableShelfPlatforms =
    item.availableShelfPlatforms && item.availableShelfPlatforms.length > 0
      ? item.availableShelfPlatforms
      : officialPlatforms.length > 0
        ? [...officialPlatforms, "Emulador"]
        : ["PC", "Emulador"];

  return {
    id: item.id ?? String(item.igdbId),
    igdbId: item.igdbId,
    title: item.title,
    slug: item.slug,
    coverUrl: item.coverUrl ?? "",
    releaseYear: item.releaseYear ?? 0,
    genres: (item.genres ?? []).filter(
      (g): g is string => typeof g === "string" && g.trim().length > 0
    ),
    officialPlatforms,
    availableShelfPlatforms,
    timeToBeatHastilyMinutes: item.timeToBeatHastilyMinutes ?? null,
    timeToBeatNormallyMinutes: item.timeToBeatNormallyMinutes ?? null,
    timeToBeatCompletelyMinutes: item.timeToBeatCompletelyMinutes ?? null,
    summary: item.summary ?? null,
    developer: item.developer ?? null,
  };
}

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

export async function searchIgdbGamesLive(
  apiClient: ApiClient,
  query: string
): Promise<CatalogGameDto[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const data = await apiClient.get<SearchGamesApiResponse>(
    `/api/games/search?q=${encodeURIComponent(trimmed)}`
  );
  const rawItems = Array.isArray(data) ? data : (data.items ?? []);
  return rawItems.map(normalizeGameItem);
}

export async function fetchDiscoverGames(
  apiClient: ApiClient
): Promise<GenreDiscoverySectionDto[]> {
  const data = await apiClient.get<DiscoverGamesApiResponse>(
    "/api/games/discover"
  );
  const rawSections = Array.isArray(data) ? data : (data.sections ?? []);
  return rawSections
    .map((section) => ({
      slug: section.slug,
      name: section.name,
      tagline: section.tagline,
      games: (section.games ?? []).map(normalizeGameItem),
    }))
    .filter((section) => section.games.length > 0);
}

export async function searchGamesRequest(
  apiClient: ApiClient,
  query: string
): Promise<CatalogGameDto[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    try {
      const sections = await fetchDiscoverGames(apiClient);
      const unique = new Map<number, CatalogGameDto>();
      for (const section of sections) {
        for (const game of section.games) {
          if (!unique.has(game.igdbId)) {
            unique.set(game.igdbId, game);
          }
          if (unique.size >= 10) break;
        }
        if (unique.size >= 10) break;
      }
      if (unique.size > 0) {
        return Array.from(unique.values());
      }
    } catch {
      // fallback abaixo em caso de offline/teste sem endpoint discover
    }
    return filterMockCatalog(trimmed);
  }

  try {
    return await searchIgdbGamesLive(apiClient, trimmed);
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

export function useDiscoverGamesQuery(enabled = true) {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: ["games", "discover"],
    queryFn: () => fetchDiscoverGames(apiClient),
    enabled,
    staleTime: 1000 * 60 * 15,
    retry: 1,
  });
}
