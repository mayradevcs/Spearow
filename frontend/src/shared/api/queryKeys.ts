import type { QueryClient } from "@tanstack/react-query";

export const QUERY_KEYS = {
  shelf: ["shelf"] as const,
  analytics: ["analytics"] as const,
  profile: ["profile"] as const,
  friends: ["friends"] as const,
  friendRequests: ["friend-requests"] as const,
  notifications: ["notifications"] as const,
  publicProfiles: ["public-profile"] as const,
  publicProfileShelves: ["public-profile-shelf"] as const,
  gameDlcsAll: ["game-dlcs"] as const,
  gameDlcs: (igdbId: number | null | undefined) => ["game-dlcs", igdbId] as const,
  dlcCounts: ["game-dlc-counts"] as const,
  publicProfile: (username: string) =>
    ["public-profile", username.toLowerCase()] as const,
  publicProfileSessions: (username: string) =>
    ["public-profile-sessions", username.toLowerCase()] as const,
  publicProfileShelf: (username: string) =>
    ["public-profile-shelf", username.toLowerCase()] as const,
  publicProfileFriends: (username: string) =>
    ["public-profile-friends", username.toLowerCase()] as const,
  staff: ["staff"] as const,
  feed: ["feed"] as const,
  friendsFeed: ["feed", "friends"] as const,
  communityStats: ["community-stats"] as const,
  catalog: ["catalog"] as const,
  discoverGames: ["discover-games"] as const,
  franchises: (query: string) => ["franchises", query] as const,
  communityHighlights: ["community-highlights"] as const,
  upcomingGames: ["upcoming-games"] as const,
  gameSessions: (gameId?: string) =>
    gameId ? (["game-sessions", gameId] as const) : (["game-sessions"] as const),
};

export async function invalidateShelfQueries(queryClient: QueryClient) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.shelf }),
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.analytics }),
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile }),
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.feed }),
  ]);
}

export async function invalidateSessionQueries(
  queryClient: QueryClient,
  gameId?: string,
  options: { includeFriends?: boolean } = {}
) {
  const tasks: Array<Promise<void>> = [
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.gameSessions(gameId) }),
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.shelf }),
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.analytics }),
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile }),
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.feed }),
  ];

  if (options.includeFriends) {
    tasks.push(queryClient.invalidateQueries({ queryKey: QUERY_KEYS.friends }));
  }

  await Promise.all(tasks);
}

export async function invalidateSocialQueries(queryClient: QueryClient) {
  await Promise.all(
    [
      QUERY_KEYS.friends,
      QUERY_KEYS.friendRequests,
      QUERY_KEYS.notifications,
      QUERY_KEYS.feed,
      ["public-profile"],
      ["public-profile-sessions"],
      ["public-profile-shelf"],
      ["public-profile-friends"],
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey }))
  );
}
