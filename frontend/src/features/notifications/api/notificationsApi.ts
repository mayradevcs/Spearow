import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import { QUERY_KEYS } from "../../../shared/api/queryKeys";
import type {
  FriendRequestDto,
  NotificationItemDto,
  NotificationsResponseDto,
} from "../../../shared/api/types";

const NOTIFICATIONS_POLL_INTERVAL_MS = 60_000;

export function useNotificationsQuery() {
  const { apiClient, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: QUERY_KEYS.notifications,
    queryFn: () =>
      apiClient.get<NotificationsResponseDto>("/api/notifications"),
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

  const rawData = query.data;
  const items: NotificationItemDto[] = Array.isArray(rawData?.items)
    ? rawData.items
    : [];
  const unreadCount =
    typeof rawData?.unreadCount === "number" ? rawData.unreadCount : 0;

  return {
    notificationsQuery: query,
    unreadCount,
    items,
  };
}

export function useNotificationActions() {
  const { apiClient, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const invalidateSocial = async (actorUsername?: string) => {
    const tasks: Array<Promise<void>> = [
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications }),
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.friends }),
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.friendRequests }),
      queryClient.invalidateQueries({ queryKey: ["public-profile"] }),
      queryClient.invalidateQueries({ queryKey: ["public-profile-sessions"] }),
      queryClient.invalidateQueries({ queryKey: ["public-profile-shelf"] }),
    ];

    if (actorUsername) {
      tasks.push(
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.publicProfile(actorUsername),
        }),
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.publicProfileSessions(actorUsername),
        }),
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.publicProfileShelf(actorUsername),
        })
      );
    }

    await Promise.all(tasks);
  };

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

  const acceptRequest = async (requestId: string, actorUsername?: string) => {
    if (!isAuthenticated) return;
    await apiClient.post<FriendRequestDto>(
      `/api/friends/requests/${requestId}/accept`
    );
    await invalidateSocial(actorUsername);
  };

  const declineRequest = async (requestId: string, actorUsername?: string) => {
    if (!isAuthenticated) return;
    await apiClient.delete(`/api/friends/requests/${requestId}`);
    await invalidateSocial(actorUsername);
  };

  return {
    markAsRead,
    markAllAsRead,
    acceptRequest,
    declineRequest,
  };
}
