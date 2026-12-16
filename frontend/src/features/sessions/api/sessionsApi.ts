import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "../../../shared/api/apiClient";
import type {
  DeleteSessionResponseDto,
  GameSessionsResponseDto,
  LogSessionRequestDto,
  LogSessionResponseDto,
  UpdateSessionRequestDto,
  UpdateSessionResponseDto,
} from "../../../shared/api/types";
import { useAuth } from "../../../app/AuthContext";

export function logSessionRequest(
  apiClient: ApiClient,
  payload: LogSessionRequestDto
): Promise<LogSessionResponseDto> {
  return apiClient.post<LogSessionResponseDto>("/api/sessions", payload);
}

export function fetchGameSessions(
  apiClient: ApiClient,
  gameId: string
): Promise<GameSessionsResponseDto> {
  return apiClient.get<GameSessionsResponseDto>(`/api/shelf/${gameId}/sessions`);
}

export function updateSessionRequest(
  apiClient: ApiClient,
  sessionId: string,
  payload: UpdateSessionRequestDto
): Promise<UpdateSessionResponseDto> {
  return apiClient.put<UpdateSessionResponseDto>(
    `/api/sessions/${sessionId}`,
    payload
  );
}

export function deleteSessionRequest(
  apiClient: ApiClient,
  sessionId: string
): Promise<DeleteSessionResponseDto> {
  return apiClient.delete<DeleteSessionResponseDto>(`/api/sessions/${sessionId}`);
}

export function useGameSessionsQuery(gameId: string | null, enabled = true) {
  const { apiClient, isAuthenticated } = useAuth();

  return useQuery({
    queryKey: ["game-sessions", gameId],
    queryFn: () => fetchGameSessions(apiClient, gameId!),
    enabled: Boolean(gameId) && isAuthenticated && enabled,
    retry: false,
  });
}

export function useLogSessionMutation() {
  const { apiClient } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: LogSessionRequestDto) =>
      logSessionRequest(apiClient, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["game-sessions"] }),
        queryClient.invalidateQueries({ queryKey: ["shelf"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics"] }),
        queryClient.invalidateQueries({ queryKey: ["profile"] }),
        queryClient.invalidateQueries({ queryKey: ["friends"] }),
        queryClient.invalidateQueries({ queryKey: ["feed"] }),
      ]);
    },
  });
}

export function useUpdateSessionMutation(gameId: string | null) {
  const { apiClient } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      sessionId,
      payload,
    }: {
      sessionId: string;
      payload: UpdateSessionRequestDto;
    }) => updateSessionRequest(apiClient, sessionId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["game-sessions", gameId] }),
        queryClient.invalidateQueries({ queryKey: ["shelf"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics"] }),
        queryClient.invalidateQueries({ queryKey: ["profile"] }),
        queryClient.invalidateQueries({ queryKey: ["feed"] }),
      ]);
    },
  });
}

export function useDeleteSessionMutation(gameId: string | null) {
  const { apiClient } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sessionId: string) =>
      deleteSessionRequest(apiClient, sessionId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["game-sessions", gameId] }),
        queryClient.invalidateQueries({ queryKey: ["shelf"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics"] }),
        queryClient.invalidateQueries({ queryKey: ["profile"] }),
        queryClient.invalidateQueries({ queryKey: ["feed"] }),
      ]);
    },
  });
}
