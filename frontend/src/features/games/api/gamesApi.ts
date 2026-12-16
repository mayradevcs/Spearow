import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import type { ApiClient } from "../../../shared/api/apiClient";
import {
  CANONICAL_PLATFORMS,
  filterCanonicalPlatforms,
} from "../../../shared/constants/platforms";
import type {
  CatalogGameDto,
  GenreDiscoverySectionDto,
} from "../../../shared/api/types";
import {
  normalizeCampaignRun,
  type RawCampaignRun,
} from "../../shelf/api/shelfApi";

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
  themes?: string[] | null;
  gameModes?: string[] | null;
  timeToBeatHastilyMinutes?: number | null;
  timeToBeatNormallyMinutes?: number | null;
  timeToBeatCompletelyMinutes?: number | null;
  mainStoryMinutes?: number | null;
  explorerMinutes?: number | null;
  completionistMinutes?: number | null;
  durationSource?: string | null;
  summary?: string | null;
  developer?: string | null;
  registeredPlatforms?: string[] | null;
  existingUserGameId?: string | null;
  userGameId?: string | null;
  runs?: RawCampaignRun[] | null;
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
  const officialPlatforms = filterCanonicalPlatforms(rawPlatforms, {
    includeEmulator: false,
  });

  const availableShelfPlatforms =
    officialPlatforms.length > 0
      ? [...officialPlatforms, "Emulador"]
      : [...CANONICAL_PLATFORMS];

  const normalizeTags = (values?: string[] | null) =>
    (values ?? [])
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .map((v) => v.trim());

  return {
    id: item.id ?? String(item.igdbId),
    igdbId: item.igdbId,
    title: item.title,
    slug: item.slug,
    coverUrl: item.coverUrl ?? "",
    releaseYear: item.releaseYear ?? 0,
    genres: normalizeTags(item.genres),
    platforms: officialPlatforms,
    officialPlatforms,
    availableShelfPlatforms,
    themes: normalizeTags(item.themes),
    gameModes: normalizeTags(item.gameModes),
    timeToBeatHastilyMinutes: item.timeToBeatHastilyMinutes ?? null,
    timeToBeatNormallyMinutes: item.timeToBeatNormallyMinutes ?? null,
    timeToBeatCompletelyMinutes: item.timeToBeatCompletelyMinutes ?? null,
    mainStoryMinutes: item.mainStoryMinutes ?? null,
    explorerMinutes: item.explorerMinutes ?? null,
    completionistMinutes: item.completionistMinutes ?? null,
    durationSource: item.durationSource ?? null,
    summary: item.summary ?? null,
    developer: item.developer ?? null,
    registeredPlatforms: normalizeTags(item.registeredPlatforms),
    existingUserGameId: item.existingUserGameId ?? item.userGameId ?? null,
    runs: (item.runs ?? []).map(normalizeCampaignRun),
  };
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
    return Array.from(unique.values());
  }

  return searchIgdbGamesLive(apiClient, trimmed);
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
