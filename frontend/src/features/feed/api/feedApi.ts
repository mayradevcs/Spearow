import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import type { ApiClient } from "../../../shared/api/apiClient";
import { QUERY_KEYS } from "../../../shared/api/queryKeys";
import type { FeedAction, FeedSessionItemDto } from "../../../shared/api/types";

interface FriendFeedResponse {
  items: {
    id: string;
    userId: string;
    displayName: string;
    username: string;
    gameId: string;
    gameTitle: string;
    coverUrl: string | null;
    action: FeedAction;
    occurredAtUtc: string;
    platform: string;
    durationMinutes: number | null;
    checkpointNote: string | null;
  }[];
}

export function sortFeedNewestFirst(
  items: FeedSessionItemDto[]
): FeedSessionItemDto[] {
  return [...items].sort(
    (a, b) => Date.parse(b.playedAt) - Date.parse(a.playedAt)
  );
}

export async function fetchPublicFeed(
  apiClient: ApiClient
): Promise<FeedSessionItemDto[]> {
  const items = await apiClient.get<FeedSessionItemDto[]>("/api/feed");
  if (!Array.isArray(items)) {
    throw new Error("Resposta inválida ao carregar o feed público.");
  }
  return sortFeedNewestFirst(items);
}

/** Novidades dos amigos nos últimos 14 dias, já em ordem do servidor. */
export function useFriendsFeedQuery() {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: QUERY_KEYS.friendsFeed,
    queryFn: async (): Promise<FeedSessionItemDto[]> => {
      const data = await apiClient.get<FriendFeedResponse>("/api/friends/feed");
      if (!Array.isArray(data?.items)) {
        throw new Error("Resposta inválida ao carregar o feed dos amigos.");
      }
      return data.items.map(({ userId, coverUrl, occurredAtUtc, ...item }) => ({
        ...item,
        playerId: userId,
        gameCoverUrl: coverUrl ?? "",
        playedAt: occurredAtUtc,
      }));
    },
    retry: false,
  });
}

export function usePublicFeedQuery() {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: ["feed"],
    queryFn: () => fetchPublicFeed(apiClient),
    retry: false,
  });
}
