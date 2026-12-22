import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import { QUERY_KEYS } from "../../../shared/api/queryKeys";
import type {
  CompleteOnboardingRequestDto,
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
          isProfilePublic: true,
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
    avatarUrl: string | null;
    isProfilePublic?: boolean;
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

  const handleCompleteOnboarding = async (
    payload: CompleteOnboardingRequestDto = {}
  ): Promise<PlayerProfileDto | undefined> => {
    if (!isAuthenticated) return undefined;
    const updated = await apiClient.post<PlayerProfileDto>(
      "/api/me/onboarding/complete",
      payload
    );
    if (updated) {
      if (accessToken) {
        setSession(accessToken, {
          id: updated.id,
          displayName: updated.displayName,
          username: updated.username,
          avatarUrl: updated.avatarUrl ?? null,
        });
      }
      queryClient.setQueryData(QUERY_KEYS.profile, updated);
    }
    return updated;
  };

  return {
    handleUpdateProfile,
    handleUpdateShowcase,
    handleToggleFriend,
    handleCompleteOnboarding,
  };
}
