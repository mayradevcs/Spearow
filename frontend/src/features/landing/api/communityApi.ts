import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import type { ApiClient } from "../../../shared/api/apiClient";

export interface CommunityStatsDto {
  memberCount: number;
  totalSessionsLogged: number;
  totalGamesCompleted: number;
}

async function fetchCommunityStats(
  apiClient: ApiClient
): Promise<CommunityStatsDto> {
  const data = await apiClient.get<CommunityStatsDto>("/api/community/stats");
  if (!data || typeof data.memberCount !== "number") {
    throw new Error("Resposta inválida ao carregar estatísticas da comunidade.");
  }
  return data;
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
