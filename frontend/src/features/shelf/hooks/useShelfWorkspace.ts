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
    abandonados: 0,
  },
  totalGames: 0,
  totalMinutes: 0,
  totalSessions: 0,
  averageMinutesPerSession: 0,
  activeAverageProgressPct: 0,
  completionRatePct: 0,
  dominantGenre: null,
  todaySummary: { date: "", totalMinutes: 0, gameTitles: [] },
  yesterdaySummary: { date: "", totalMinutes: 0, gameTitles: [] },
  genreDistribution: [],
  platformDistribution: [],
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
    shelfQuery,
    isShelfLoading: isAuthenticated && shelfQuery.isPending,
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
    analyticsQuery,
    isAnalyticsLoading: isAuthenticated && analyticsQuery.isPending,
    analytics: isAuthenticated
      ? (analyticsQuery.data ?? EMPTY_ANALYTICS)
      : EMPTY_ANALYTICS,
  };
}

export function useShelfMutations() {
  const { apiClient, isAuthenticated, openAuthModal } = useAuth();
  const queryClient = useQueryClient();

  const handleRegisterSession = async (
    entryId: string,
    payload: {
      percentageReached: number;
      minutesPlayed: number | null;
      note: string | null;
    }
  ) => {
    if (!isAuthenticated) return;
    await apiClient.post(`/api/shelf/${entryId}/sessions`, payload);
    await invalidateShelfQueries(queryClient);
  };

  const handleCompleteGame = async (
    entryId: string,
    payload: {
      completedMainStory: boolean;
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
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.catalog }),
    ]);
  };

  return {
    handleRegisterSession,
    handleCompleteGame,
    handleMoveStatus,
    handleAddToShelf,
  };
}
