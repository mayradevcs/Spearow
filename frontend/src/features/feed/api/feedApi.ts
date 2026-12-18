import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import type { ApiClient } from "../../../shared/api/apiClient";
import type { FeedSessionItemDto } from "../../../shared/api/types";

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

export function usePublicFeedQuery() {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: ["feed"],
    queryFn: () => fetchPublicFeed(apiClient),
    retry: false,
  });
}
