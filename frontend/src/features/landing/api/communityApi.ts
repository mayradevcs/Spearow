import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import type { ApiClient } from "../../../shared/api/apiClient";

export interface CommunityStatsDto {
  memberCount: number;
  totalSessionsLogged: number;
  totalGamesCompleted: number;
}

const FALLBACK_STATS: CommunityStatsDto = {
  memberCount: 0,
  totalSessionsLogged: 0,
  totalGamesCompleted: 0,
};

export async function fetchCommunityStats(
  apiClient: ApiClient
): Promise<CommunityStatsDto> {
  try {
    const data = await apiClient.get<CommunityStatsDto>("/api/community/stats");
    if (!data || typeof data.memberCount !== "number") {
      return FALLBACK_STATS;
    }
    return data;
  } catch {
    return FALLBACK_STATS;
  }
}

export function useCommunityStatsQuery() {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: ["community-stats"],
    queryFn: () => fetchCommunityStats(apiClient),
    staleTime: 60_000,
    retry: false,
  });
}
