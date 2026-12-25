import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import { QUERY_KEYS } from "../../../shared/api/queryKeys";
import type { FriendListVisibility } from "../../../shared/api/types";

export interface PrivacySettings {
  isProfilePublic: boolean;
  isListedInDiscover: boolean;
  showActivityToFriends: boolean;
  allowFriendRequests: boolean;
  friendListVisibility: FriendListVisibility;
}

export interface DeviceSession {
  id: string;
  userAgent: string | null;
  lastActiveAtUtc: string | null;
  isCurrent: boolean;
}

const SESSIONS_KEY = ["account-sessions"] as const;

export function useDeviceSessionsQuery() {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: SESSIONS_KEY,
    queryFn: () => apiClient.get<DeviceSession[]>("/api/account/sessions"),
    retry: false,
  });
}

export function useAccountMutations() {
  const { apiClient } = useAuth();
  const queryClient = useQueryClient();
  const refreshProfile = () =>
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile });
  const refreshSessions = () =>
    queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });

  return {
    changePassword: async (currentPassword: string, newPassword: string) => {
      await apiClient.put<void>("/api/account/password", {
        currentPassword,
        newPassword,
      });
      await refreshSessions();
    },
    requestEmailChange: (newEmail: string, currentPassword: string) =>
      apiClient.post<void>("/api/account/email", { newEmail, currentPassword }),
    confirmEmailChange: async (code: string) => {
      await apiClient.post<void>("/api/account/email/confirm", { code });
      await refreshProfile();
    },
    updatePrivacy: async (settings: PrivacySettings) => {
      await apiClient.put<void>("/api/account/privacy", settings);
      await refreshProfile();
    },
    changeUsername: async (newUsername: string, currentPassword: string) => {
      await apiClient.put<void>("/api/account/username", {
        newUsername,
        currentPassword,
      });
      // O username também vive na sessão em memória e em caches por perfil.
      await apiClient.refreshToken();
      await queryClient.invalidateQueries();
    },
    exportData: () => apiClient.get<unknown>("/api/account/export"),
    revokeSession: async (id: string) => {
      await apiClient.delete(`/api/account/sessions/${id}`);
      await refreshSessions();
    },
    revokeOtherSessions: async () => {
      await apiClient.delete("/api/account/sessions");
      await refreshSessions();
    },
  };
}
