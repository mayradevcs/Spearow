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

export interface TwoFactorStatus {
  enabled: boolean;
  recoveryCodesLeft: number;
}

export interface TwoFactorSetup {
  secret: string;
  qrCodeDataUrl: string;
}

interface RecoveryCodes {
  codes: string[];
}

const SESSIONS_KEY = ["account-sessions"] as const;
const TWO_FACTOR_KEY = ["account-two-factor"] as const;
const TWO_FACTOR_URL = "/api/account/two-factor";

export function useDeviceSessionsQuery() {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: SESSIONS_KEY,
    queryFn: () => apiClient.get<DeviceSession[]>("/api/account/sessions"),
    retry: false,
  });
}

export function useTwoFactorQuery() {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: TWO_FACTOR_KEY,
    queryFn: () => apiClient.get<TwoFactorStatus>(TWO_FACTOR_URL),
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
  const refreshTwoFactor = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: TWO_FACTOR_KEY }),
      refreshProfile(),
    ]);

  return {
    setupTwoFactor: (currentPassword: string) =>
      apiClient.post<TwoFactorSetup>(`${TWO_FACTOR_URL}/setup`, { currentPassword }),
    enableTwoFactor: async (code: string) => {
      const result = await apiClient.post<RecoveryCodes>(`${TWO_FACTOR_URL}/enable`, { code });
      await Promise.all([refreshTwoFactor(), refreshSessions()]);
      return result;
    },
    disableTwoFactor: async (currentPassword: string, code: string) => {
      await apiClient.post<void>(`${TWO_FACTOR_URL}/disable`, { currentPassword, code });
      await refreshTwoFactor();
    },
    renewRecoveryCodes: async (currentPassword: string, code: string) => {
      const result = await apiClient.post<RecoveryCodes>(`${TWO_FACTOR_URL}/recovery-codes`, {
        currentPassword,
        code,
      });
      await refreshTwoFactor();
      return result;
    },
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
    updateNotifications: async (notifyReactions: boolean) => {
      await apiClient.put<void>("/api/account/notifications", { notifyReactions });
      await refreshProfile();
    },
    changeUsername: async (newUsername: string, currentPassword: string) => {
      await apiClient.put<void>("/api/account/username", {
        newUsername,
        currentPassword,
      });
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
