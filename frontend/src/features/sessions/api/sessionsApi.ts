import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "../../../shared/api/apiClient";
import type {
  LogSessionRequestDto,
  LogSessionResponseDto,
} from "../../../shared/api/types";
import { useAuth } from "../../../app/AuthContext";

export function logSessionRequest(
  apiClient: ApiClient,
  payload: LogSessionRequestDto
): Promise<LogSessionResponseDto> {
  return apiClient.post<LogSessionResponseDto>("/api/sessions", payload);
}

export function useLogSessionMutation() {
  const { apiClient } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: LogSessionRequestDto) =>
      logSessionRequest(apiClient, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["shelf"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics"] }),
        queryClient.invalidateQueries({ queryKey: ["profile"] }),
        queryClient.invalidateQueries({ queryKey: ["friends"] }),
        queryClient.invalidateQueries({ queryKey: ["feed"] }),
      ]);
    },
  });
}
