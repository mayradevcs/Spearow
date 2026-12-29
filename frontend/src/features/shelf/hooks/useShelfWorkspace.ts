import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import { updateShelfStatusRequest } from "../../../shared/api/campaignRunsApi";
import {
  QUERY_KEYS,
  invalidateShelfQueries,
} from "../../../shared/api/queryKeys";
import type {
  AnalyticsDto,
  CatalogGameDto,
  CompletionTier,
  ShelfStatusSlug,
} from "../../../shared/api/types";
import {
  addGameToShelfRequest,
  fetchMyShelfWithProgression,
} from "../api/shelfApi";

export const EMPTY_ANALYTICS: AnalyticsDto = {
  todayDate: new Date().toISOString().slice(0, 10),
  countsByStatus: {
    "jogando-agora": 0,
    "quero-jogar": 0,
    pausados: 0,
    finalizados: 0,
  },
  totalGames: 0,
  totalMinutes: 0,
  totalSessions: 0,
  averageMinutesPerSession: 0,
  completionRatePct: 0,
  dominantGenre: null,
  todaySummary: { date: "", totalMinutes: 0, gameTitles: [] },
  yesterdaySummary: { date: "", totalMinutes: 0, gameTitles: [] },
  genreDistribution: [],
  platformDistribution: [],
  sessionsByWeekday: [0, 0, 0, 0, 0, 0, 0],
  sessionRhythm: [],
  recentSessions: [],
  recommendation: null,
};

export function useShelfQuery() {
  const { apiClient, isAuthenticated } = useAuth();

  const shelfQuery = useQuery({
    queryKey: QUERY_KEYS.shelf,
    queryFn: () => fetchMyShelfWithProgression(apiClient),
    enabled: isAuthenticated,
    retry: false,
  });

  return {
    isShelfLoading: isAuthenticated && shelfQuery.isPending,
    isShelfError: isAuthenticated && shelfQuery.isError && !shelfQuery.data,
    refetchShelf: () => void shelfQuery.refetch(),
    shelf: isAuthenticated ? (shelfQuery.data?.items ?? []) : [],
    shelfProgression: isAuthenticated
      ? (shelfQuery.data?.progression ?? null)
      : null,
  };
}

export function useAnalyticsQuery() {
  const { apiClient, isAuthenticated } = useAuth();

  const analyticsQuery = useQuery({
    queryKey: QUERY_KEYS.analytics,
    queryFn: () => apiClient.get<AnalyticsDto>("/api/analytics"),
    enabled: isAuthenticated,
    retry: false,
  });

  return {
    isAnalyticsError: isAuthenticated && analyticsQuery.isError,
    refetchAnalytics: () => void analyticsQuery.refetch(),
    analytics: isAuthenticated
      ? (analyticsQuery.data ?? EMPTY_ANALYTICS)
      : EMPTY_ANALYTICS,
  };
}

export function useShelfMutations() {
  const { apiClient, isAuthenticated, openAuthModal } = useAuth();
  const queryClient = useQueryClient();

  const handleCompleteGame = async (
    entryId: string,
    payload: {
      completed100Percent: boolean;
      completionYear: number | null;
      platform?: string;
    }
  ) => {
    if (!isAuthenticated) return;
    await apiClient.post(`/api/shelf/${entryId}/complete`, payload);
    await invalidateShelfQueries(queryClient);
  };

  const handleMoveStatus = async (
    entryId: string,
    status: Exclude<ShelfStatusSlug, "finalizados">,
    options?: { checkpointNote?: string | null }
  ) => {
    if (!isAuthenticated) return;
    await updateShelfStatusRequest(apiClient, entryId, status, options);
    await invalidateShelfQueries(queryClient);
  };

  const handleAddToShelf = async (payload: {
    gameId: string;
    game?: CatalogGameDto;
    platform: string;
    status: ShelfStatusSlug;
    completionYear?: number | null;
    completionTier?: CompletionTier;
    checkpointNote?: string | null;
  }) => {
    if (!isAuthenticated) {
      openAuthModal("register");
      return;
    }
    if (!payload.game) {
      throw new Error("Jogo não encontrado no catálogo.");
    }
    await addGameToShelfRequest(
      apiClient,
      payload.game,
      payload.status,
      payload.platform,
      payload.completionYear,
      payload.checkpointNote,
      payload.completionTier
    );
    await Promise.all([
      invalidateShelfQueries(queryClient),
    ]);
  };

  return {
    handleCompleteGame,
    handleMoveStatus,
    handleAddToShelf,
  };
}
