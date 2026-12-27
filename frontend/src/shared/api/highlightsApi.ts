import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../app/AuthContext";
import { QUERY_KEYS } from "./queryKeys";

export interface CommunityTopGameDto {
  gameId: string;
  title: string;
  coverUrl: string | null;
  playerCount: number;
  playingNowCount: number;
  playingNowNames: string[];
}

/** O jogo do momento. Sem arte, vale a que vem com o site; `igdbId` 0 é o destaque padrão. */
export interface FeaturedGameDto {
  igdbId: number;
  title: string;
  artUrl: string | null;
}

export interface CommunityHighlightsDto {
  topGames: CommunityTopGameDto[];
  game?: FeaturedGameDto;
  featured: { playingNow: number; completed: number; wantToPlay: number };
}

export const DEFAULT_FEATURED: FeaturedGameDto = { igdbId: 0, title: "Grand Theft Auto VI", artUrl: null };

export function useCommunityHighlightsQuery() {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: QUERY_KEYS.communityHighlights,
    queryFn: async () => {
      const data = await apiClient.get<CommunityHighlightsDto>("/api/community/highlights");
      if (!data?.topGames || !data.featured) throw new Error("Resposta inválida ao carregar a comunidade.");
      return data;
    },
    staleTime: 60_000,
    retry: false,
  });
}
