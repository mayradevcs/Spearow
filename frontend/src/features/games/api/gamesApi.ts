import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import { isAbortError, type ApiClient } from "../../../shared/api/apiClient";
import {
  buildRunPlatformOptions,
  filterOfficialPlatforms,
} from "../../../shared/constants/platforms";
import type {
  CatalogGameDto,
  GenreDiscoverySectionDto,
} from "../../../shared/api/types";
import {
  normalizeCampaignRun,
  type RawCampaignRun,
} from "../../../shared/lib/campaignRuns";
import { QUERY_KEYS } from "../../../shared/api/queryKeys";
import { MIN_SEARCH_QUERY_LENGTH } from "../../../shared/lib/useDebouncedValue";

interface RawSearchGameItem {
  id?: string;
  igdbId: number;
  title: string;
  slug?: string;
  coverUrl?: string | null;
  releaseYear?: number | null;
  firstReleaseDate?: string | null;
  isUnreleased?: boolean;
  genres?: string[] | null;
  platforms?: string[] | null;
  officialPlatforms?: string[] | null;
  availableShelfPlatforms?: string[] | null;
  themes?: string[] | null;
  gameModes?: string[] | null;
  bannerUrl?: string | null;
  timeToBeatHastilyMinutes?: number | null;
  timeToBeatNormallyMinutes?: number | null;
  timeToBeatCompletelyMinutes?: number | null;
  mainStoryMinutes?: number | null;
  explorerMinutes?: number | null;
  completionistMinutes?: number | null;
  durationSource?: string | null;
  summary?: string | null;
  developer?: string | null;
  franchiseSlug?: string | null;
  franchiseName?: string | null;
  collectionName?: string | null;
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

function normalizeGameItem(item: RawSearchGameItem): CatalogGameDto {
  const rawPlatforms = item.officialPlatforms ?? item.platforms ?? [];
  const officialPlatforms = filterOfficialPlatforms(rawPlatforms, {
    includeUniversalExecution: false,
  });

  const availableShelfPlatforms = buildRunPlatformOptions(officialPlatforms);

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
    firstReleaseDate: item.firstReleaseDate ?? null,
    isUnreleased: Boolean(item.isUnreleased),
    genres: normalizeTags(item.genres),
    platforms: officialPlatforms,
    officialPlatforms,
    availableShelfPlatforms,
    themes: normalizeTags(item.themes),
    gameModes: normalizeTags(item.gameModes),
    bannerUrl: item.bannerUrl ?? null,
    timeToBeatHastilyMinutes: item.timeToBeatHastilyMinutes ?? null,
    timeToBeatNormallyMinutes: item.timeToBeatNormallyMinutes ?? null,
    timeToBeatCompletelyMinutes: item.timeToBeatCompletelyMinutes ?? null,
    mainStoryMinutes: item.mainStoryMinutes ?? null,
    explorerMinutes: item.explorerMinutes ?? null,
    completionistMinutes: item.completionistMinutes ?? null,
    durationSource: item.durationSource ?? null,
    summary: item.summary ?? null,
    developer: item.developer ?? null,
    franchiseSlug: item.franchiseSlug ?? null,
    franchiseName: item.franchiseName ?? item.collectionName ?? null,
    collectionName: item.collectionName ?? item.franchiseName ?? null,
    registeredPlatforms: normalizeTags(item.registeredPlatforms),
    existingUserGameId: item.existingUserGameId ?? item.userGameId ?? null,
    runs: (item.runs ?? []).map(normalizeCampaignRun),
  };
}

export async function searchIgdbGamesLive(
  apiClient: ApiClient,
  query: string,
  signal?: AbortSignal
): Promise<CatalogGameDto[]> {
  const trimmed = query.trim();
  if (trimmed.length < MIN_SEARCH_QUERY_LENGTH) {
    return [];
  }

  const data = await apiClient.get<SearchGamesApiResponse>(
    `/api/games/search?q=${encodeURIComponent(trimmed)}`,
    signal ? { signal } : undefined
  );
  const rawItems = Array.isArray(data) ? data : data.items;
  if (!rawItems) throw new Error("Resposta inválida da busca de jogos.");
  return rawItems.map(normalizeGameItem);
}

export async function fetchDiscoverGames(
  apiClient: ApiClient,
  signal?: AbortSignal
): Promise<GenreDiscoverySectionDto[]> {
  const data = await apiClient.get<DiscoverGamesApiResponse>(
    "/api/games/discover",
    signal ? { signal } : undefined
  );
  const rawSections = Array.isArray(data) ? data : data.sections;
  if (!rawSections) throw new Error("Resposta inválida do catálogo.");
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
  query: string,
  signal?: AbortSignal,
  discover = () => fetchDiscoverGames(apiClient, signal)
): Promise<CatalogGameDto[]> {
  const trimmed = query.trim();
  if (trimmed.length < MIN_SEARCH_QUERY_LENGTH) {
    const sections = await discover();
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

  return searchIgdbGamesLive(apiClient, trimmed, signal);
}

export function useGameSearchQuery(debouncedQuery: string, enabled: boolean) {
  const { apiClient } = useAuth();
  const queryClient = useQueryClient();
  const trimmed = debouncedQuery.trim();
  const effectiveQuery =
    trimmed.length >= MIN_SEARCH_QUERY_LENGTH ? trimmed : "";

  const [data, setData] = useState<CatalogGameDto[] | undefined>(undefined);
  const [isFetching, setIsFetching] = useState(false);
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setIsFetching(false);
      return;
    }

    const controller = new AbortController();
    setIsFetching(true);
    setIsError(false);

    searchGamesRequest(apiClient, effectiveQuery, controller.signal, () =>
      // Mesma chave da tela do Catálogo: abrir a paleta não repete a chamada.
      queryClient.fetchQuery({
        queryKey: QUERY_KEYS.discoverGames,
        queryFn: ({ signal }) => fetchDiscoverGames(apiClient, signal),
        staleTime: 5 * 60_000,
      })
    )
      .then((items) => {
        if (!controller.signal.aborted) {
          setData(items);
          setIsError(false);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) {
          return;
        }
        setData([]);
        setIsError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsFetching(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [apiClient, queryClient, effectiveQuery, enabled]);

  return { data, isFetching, isError };
}

/** Lançamentos mais aguardados, já em ordem de data. */
export function useUpcomingGamesQuery() {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: QUERY_KEYS.upcomingGames,
    queryFn: async () => {
      const data = await apiClient.get<{ items?: RawSearchGameItem[] }>("/api/games/upcoming");
      if (!data?.items) throw new Error("Resposta inválida dos lançamentos.");
      return data.items.map(normalizeGameItem);
    },
    staleTime: 60 * 60_000,
    retry: false,
  });
}
