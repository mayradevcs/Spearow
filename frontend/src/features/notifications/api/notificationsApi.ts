import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import { QUERY_KEYS, invalidateSocialQueries } from "../../../shared/api/queryKeys";
import type {
  FriendRequestDto,
  NotificationsResponseDto,
} from "../../../shared/api/types";

const NOTIFICATIONS_POLL_INTERVAL_MS = 60_000;

export function useNotificationsQuery() {
  const { apiClient, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: QUERY_KEYS.notifications,
    queryFn: async () => {
      const data =
        await apiClient.get<NotificationsResponseDto>("/api/notifications");
      if (!Array.isArray(data?.items) || typeof data.unreadCount !== "number") {
        throw new Error("Resposta inválida ao carregar notificações.");
      }
      return data;
    },
    enabled: isAuthenticated,
    retry: false,
    refetchOnMount: true,
    refetchInterval: () =>
      typeof document !== "undefined" && document.visibilityState === "hidden"
        ? false
        : NOTIFICATIONS_POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });

  useEffect(() => {
    if (!isAuthenticated || typeof document === "undefined") {
      return;
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.notifications,
        });
        void queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.friendRequests,
        });
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isAuthenticated, queryClient]);

  return {
    isError: query.isError,
    unreadCount: query.data?.unreadCount ?? 0,
    items: query.data?.items ?? [],
  };
}

export function useNotificationActions() {
  const { apiClient, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const markAsRead = async (id: string) => {
    if (!isAuthenticated) return;
    await apiClient.patch(`/api/notifications/${id}/read`);
    await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications });
  };

  const markAllAsRead = async () => {
    if (!isAuthenticated) return;
    await apiClient.patch("/api/notifications/read-all");
    await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications });
  };

  const acceptRequest = async (requestId: string) => {
    if (!isAuthenticated) return;
    await apiClient.post<FriendRequestDto>(
      `/api/friends/requests/${requestId}/accept`
    );
    await invalidateSocialQueries(queryClient);
  };

  const declineRequest = async (requestId: string) => {
    if (!isAuthenticated) return;
    await apiClient.delete(`/api/friends/requests/${requestId}`);
    await invalidateSocialQueries(queryClient);
  };

  return {
    markAsRead,
    markAllAsRead,
    acceptRequest,
    declineRequest,
  };
}
