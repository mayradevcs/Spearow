import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import type { ApiClient } from "../../../shared/api/apiClient";
import { mockFeedSessions } from "../../../shared/api/mockData";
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
  try {
    const items = await apiClient.get<FeedSessionItemDto[]>("/api/feed");
    return sortFeedNewestFirst(items);
  } catch {
    return sortFeedNewestFirst(mockFeedSessions);
  }
}

export function usePublicFeedQuery() {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: ["feed"],
    queryFn: () => fetchPublicFeed(apiClient),
  });
}
