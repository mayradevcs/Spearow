import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import { QUERY_KEYS } from "../../../shared/api/queryKeys";

export interface CommunityTopGameDto {
  gameId: string;
  title: string;
  coverUrl: string | null;
  playerCount: number;
  playingNowCount: number;
  playingNowNames: string[];
}

export interface CommunityHighlightsDto {
  topGames: CommunityTopGameDto[];
  featured: { playingNow: number; completed: number; wantToPlay: number };
}

export function useCommunityHighlightsQuery(featuredTitle: string) {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: QUERY_KEYS.communityHighlights,
    queryFn: async () => {
      const data = await apiClient.get<CommunityHighlightsDto>(
        `/api/community/highlights?featured=${encodeURIComponent(featuredTitle)}`
      );
      if (!data?.topGames || !data.featured) throw new Error("Resposta inválida ao carregar a comunidade.");
      return data;
    },
    staleTime: 60_000,
    retry: false,
  });
}
