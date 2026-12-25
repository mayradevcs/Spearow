import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import { QUERY_KEYS } from "../../../shared/api/queryKeys";
import type {
  CompleteOnboardingRequestDto,
  FriendActivityDto,
  FriendRequestDto,
  PlayerProfileDto,
  PlayerProgressionSummary,
  ProfileSessionsResponseDto,
  PublicProfileDto,
  PublicProfileFriendsResponseDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import {
  normalizeShelfEntry,
  type RawShelfResponse,
} from "../../../shared/lib/shelfNormalizers";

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

export function usePublicProfileQuery(username: string) {
  const { apiClient, isInitializing } = useAuth();
  const normalized = username.trim();

  return useQuery({
    queryKey: QUERY_KEYS.publicProfile(normalized),
    queryFn: () =>
      apiClient.get<PublicProfileDto>(
        `/api/profiles/${encodeURIComponent(normalized)}`
      ),
    enabled: !isInitializing && normalized.length > 0,
    retry: false,
  });
}

export function usePublicProfileSessionsQuery(
  username: string,
  enabled: boolean
) {
  const { apiClient, isInitializing } = useAuth();
  const normalized = username.trim();

  return useQuery({
    queryKey: QUERY_KEYS.publicProfileSessions(normalized),
    queryFn: () =>
      apiClient.get<ProfileSessionsResponseDto>(
        `/api/profiles/${encodeURIComponent(normalized)}/sessions`
      ),
    enabled: !isInitializing && enabled && normalized.length > 0,
    retry: false,
  });
}

export function usePublicProfileShelfQuery(username: string, enabled: boolean) {
  const { apiClient, isInitializing } = useAuth();
  const normalized = username.trim();

  return useQuery({
    queryKey: QUERY_KEYS.publicProfileShelf(normalized),
    queryFn: async () => {
      const raw = await apiClient.get<RawShelfResponse>(
        `/api/profiles/${encodeURIComponent(normalized)}/shelf`
      );
      const rawItems = Array.isArray(raw) ? raw : (raw?.items ?? []);
      const progression: PlayerProgressionSummary | null = Array.isArray(raw)
        ? null
        : (raw?.progression ?? null);
      const items: ShelfEntryDto[] = rawItems.map(normalizeShelfEntry);
      return { items, progression };
    },
    enabled: !isInitializing && enabled && normalized.length > 0,
    retry: false,
  });
}

export function usePublicProfileFriendsQuery(
  username: string,
  enabled: boolean
) {
  const { apiClient, isInitializing } = useAuth();
  const normalized = username.trim();

  return useQuery({
    queryKey: QUERY_KEYS.publicProfileFriends(normalized),
    queryFn: () =>
      apiClient.get<PublicProfileFriendsResponseDto>(
        `/api/profiles/${encodeURIComponent(normalized)}/friends`
      ),
    enabled: !isInitializing && enabled && normalized.length > 0,
    retry: false,
  });
}

export function useProfileMutations() {
  const { accessToken, apiClient, clearSession, isAuthenticated, setSession } =
    useAuth();
  const queryClient = useQueryClient();

  const invalidateFriendshipQueries = async (targetUsername?: string) => {
    const tasks: Array<Promise<void>> = [
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.friends }),
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.friendRequests }),
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications }),
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.feed }),
      queryClient.invalidateQueries({ queryKey: ["public-profile"] }),
      queryClient.invalidateQueries({ queryKey: ["public-profile-sessions"] }),
      queryClient.invalidateQueries({ queryKey: ["public-profile-shelf"] }),
      queryClient.invalidateQueries({ queryKey: ["public-profile-friends"] }),
    ];

    if (targetUsername) {
      tasks.push(
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.publicProfile(targetUsername),
        }),
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.publicProfileSessions(targetUsername),
        }),
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.publicProfileShelf(targetUsername),
        }),
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.publicProfileFriends(targetUsername),
        })
      );
    }

    await Promise.all(tasks);
  };

  const handleUpdateProfile = async (payload: {
    displayName: string;
    bio: string;
    favoritePlatform: string;
    avatarUrl: string | null;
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

  const handleDeleteAccount = async () => {
    await apiClient.delete("/api/account");
    clearSession();
    queryClient.clear();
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

  const sendFriendRequest = async (
    targetUserId: string,
    targetUsername?: string
  ) => {
    if (!isAuthenticated) return;
    await apiClient.post<FriendRequestDto>(
      `/api/friends/requests/${targetUserId}`
    );
    await invalidateFriendshipQueries(targetUsername);
  };

  const acceptFriendRequest = async (
    requestId: string,
    targetUsername?: string
  ) => {
    if (!isAuthenticated) return;
    await apiClient.post<FriendRequestDto>(
      `/api/friends/requests/${requestId}/accept`
    );
    await invalidateFriendshipQueries(targetUsername);
  };

  const cancelOrDeclineFriendRequest = async (
    requestId: string,
    targetUsername?: string
  ) => {
    if (!isAuthenticated) return;
    await apiClient.delete(`/api/friends/requests/${requestId}`);
    await invalidateFriendshipQueries(targetUsername);
  };

  const removeFriend = async (friendId: string, targetUsername?: string) => {
    if (!isAuthenticated) return;
    await apiClient.delete(`/api/friends/${friendId}`);
    await invalidateFriendshipQueries(targetUsername);
  };

  const handleToggleFriend = async (
    friendId: string,
    currentlyFriend: boolean
  ) => {
    if (!isAuthenticated) return;
    if (currentlyFriend) {
      await removeFriend(friendId);
    } else {
      await sendFriendRequest(friendId);
    }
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
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["public-profile"] }),
        queryClient.invalidateQueries({ queryKey: ["public-profile-shelf"] }),
      ]);
    }
    return updated;
  };

  return {
    handleUpdateProfile,
    handleUpdateShowcase,
    handleDeleteAccount,
    sendFriendRequest,
    acceptFriendRequest,
    cancelOrDeclineFriendRequest,
    removeFriend,
    handleToggleFriend,
    handleCompleteOnboarding,
  };
}
