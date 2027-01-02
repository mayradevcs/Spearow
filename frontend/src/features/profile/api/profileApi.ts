import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import { QUERY_KEYS, invalidateSocialQueries } from "../../../shared/api/queryKeys";
import type {
  CompleteOnboardingRequestDto,
  FriendActivityDto,
  FriendRequestDto,
  PlayerProfileDto,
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
      if (!raw.items) throw new Error("Resposta inválida da estante pública.");
      const items: ShelfEntryDto[] = raw.items.map(normalizeShelfEntry);
      return { items };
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

export interface UpdateShowcasePayload {
  favoriteGameId: string | null;
  favoriteFranchiseSlug: string | null;
  favoriteFranchiseName: string | null;
  guiltyPleasureGameId: string | null;
}

export interface UpdateProfilePayload {
  displayName: string;
  bio: string;
  favoritePlatform: string;
  avatarUrl: string | null;
  ownedPlatforms?: string[];
}

export function useProfileMutations() {
  const { accessToken, apiClient, clearSession, isAuthenticated, setSession } =
    useAuth();
  const queryClient = useQueryClient();

  const handleUpdateProfile = async (payload: UpdateProfilePayload) => {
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

  const handleDeleteAccount = async (currentPassword: string) => {
    await apiClient.delete("/api/account", { currentPassword });
    clearSession();
    queryClient.clear();
  };

  const handleUpdateShowcase = async (payload: UpdateShowcasePayload) => {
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

  const sendFriendRequest = async (targetUserId: string) => {
    if (!isAuthenticated) return;
    await apiClient.post<FriendRequestDto>(
      `/api/friends/requests/${targetUserId}`
    );
    await invalidateSocialQueries(queryClient);
  };

  const acceptFriendRequest = async (requestId: string) => {
    if (!isAuthenticated) return;
    await apiClient.post<FriendRequestDto>(
      `/api/friends/requests/${requestId}/accept`
    );
    await invalidateSocialQueries(queryClient);
  };

  const cancelOrDeclineFriendRequest = async (requestId: string) => {
    if (!isAuthenticated) return;
    await apiClient.delete(`/api/friends/requests/${requestId}`);
    await invalidateSocialQueries(queryClient);
  };

  const removeFriend = async (friendId: string) => {
    if (!isAuthenticated) return;
    await apiClient.delete(`/api/friends/${friendId}`);
    await invalidateSocialQueries(queryClient);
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
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.publicProfiles }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.publicProfileShelves }),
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
