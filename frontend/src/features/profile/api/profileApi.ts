import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import { QUERY_KEYS } from "../../../shared/api/queryKeys";
import type {
  AvatarColor,
  FriendActivityDto,
  PlayerProfileDto,
} from "../../../shared/api/types";

export function useProfileQuery() {
  const { apiClient, isAuthenticated, player: sessionPlayer } = useAuth();

  const profileQuery = useQuery({
    queryKey: QUERY_KEYS.profile,
    queryFn: () => apiClient.get<PlayerProfileDto>("/api/profile"),
    enabled: isAuthenticated,
    retry: false,
  });

  const activePlayer: PlayerProfileDto | null =
    isAuthenticated && sessionPlayer
      ? (profileQuery.data ?? {
          ...sessionPlayer,
          avatarUrl: sessionPlayer.avatarUrl ?? null,
          email: "",
          emailConfirmed: true,
          bio: null,
          favoritePlatform: null,
          isPublicProfile: true,
          favoriteGenre: null,
        })
      : null;

  return { profileQuery, activePlayer };
}

export function useFriendsQuery() {
  const { apiClient, isAuthenticated } = useAuth();

  const friendsQuery = useQuery({
    queryKey: QUERY_KEYS.friends,
    queryFn: () => apiClient.get<FriendActivityDto[]>("/api/friends"),
    enabled: isAuthenticated,
    retry: false,
  });

  return {
    friendsQuery,
    friends: isAuthenticated ? (friendsQuery.data ?? []) : [],
  };
}

export function useProfileMutations() {
  const { accessToken, apiClient, isAuthenticated, setSession } = useAuth();
  const queryClient = useQueryClient();

  const handleUpdateProfile = async (payload: {
    displayName: string;
    bio: string;
    favoritePlatform: string;
    avatarColor: AvatarColor;
    avatarUrl: string | null;
    isPublicProfile?: boolean;
    gamerTitle?: string | null;
    ownedPlatforms?: string[];
  }) => {
    if (!isAuthenticated) return;
    const updated = await apiClient.put<PlayerProfileDto>("/api/profile", payload);
    if (updated && accessToken) {
      setSession(accessToken, {
        id: updated.id,
        displayName: updated.displayName,
        username: updated.username,
        avatarColor: updated.avatarColor,
        avatarUrl: updated.avatarUrl ?? null,
      });
      queryClient.setQueryData(QUERY_KEYS.profile, updated);
    }
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile }),
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.feed }),
    ]);
  };

  const handleUpdateShowcase = async (payload: {
    favoriteGameId: string | null;
    favoriteFranchiseSlug: string | null;
    favoriteFranchiseName: string | null;
    guiltyPleasureGameId: string | null;
  }) => {
    if (!isAuthenticated) return;
    const updated = await apiClient.put<PlayerProfileDto>(
      "/api/profile/showcase",
      payload
    );
    if (updated) {
      queryClient.setQueryData(QUERY_KEYS.profile, updated);
    }
    await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile });
  };

  const handleToggleFriend = async (
    friendId: string,
    currentlyFriend: boolean
  ) => {
    if (!isAuthenticated) return;
    if (currentlyFriend) {
      await apiClient.delete(`/api/friends/${friendId}`);
    } else {
      await apiClient.post(`/api/friends/${friendId}`);
    }
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.friends }),
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.feed }),
    ]);
  };

  return { handleUpdateProfile, handleUpdateShowcase, handleToggleFriend };
}
