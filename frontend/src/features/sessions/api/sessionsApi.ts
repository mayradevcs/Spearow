import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "../../../shared/api/apiClient";
import {
  QUERY_KEYS,
  invalidateSessionQueries,
} from "../../../shared/api/queryKeys";
import type {
  DeleteSessionResponseDto,
  GameSessionsResponseDto,
  LogSessionRequestDto,
  LogSessionResponseDto,
  ShelfEntryDto,
  UpdateSessionRequestDto,
  UpdateSessionResponseDto,
} from "../../../shared/api/types";
import { MAX_CHECKPOINT_LENGTH } from "../../../shared/lib/sessionDuration";
import { useAuth } from "../../../app/AuthContext";

export function buildLogSessionPayload(
  entry: ShelfEntryDto,
  resolvedShelfEntryId: string,
  durationMinutes: number,
  checkpointNote: string
): LogSessionRequestDto {
  const trimmedNote = checkpointNote.trim().slice(0, MAX_CHECKPOINT_LENGTH);
  const metadataPlatforms =
    entry.platforms.length > 0
      ? entry.platforms
      : (entry.officialPlatforms ?? []);

  return {
    shelfEntryId: resolvedShelfEntryId,
    durationMinutes,
    checkpointNote: trimmedNote.length > 0 ? trimmedNote : null,
    ...(entry.igdbId && entry.igdbId > 0 ? { igdbId: entry.igdbId } : {}),
    title: entry.title,
    coverUrl: entry.coverUrl || null,
    releaseYear: entry.releaseYear > 0 ? entry.releaseYear : null,
    developer: entry.developer ?? null,
    platforms: metadataPlatforms,
    genres: entry.genres,
    themes: entry.themes,
    ...(entry.timeToBeatHastilyMinutes != null
      ? { timeToBeatHastilyMinutes: entry.timeToBeatHastilyMinutes }
      : {}),
    ...(entry.timeToBeatNormallyMinutes != null
      ? { timeToBeatNormallyMinutes: entry.timeToBeatNormallyMinutes }
      : {}),
    ...(entry.timeToBeatCompletelyMinutes != null
      ? { timeToBeatCompletelyMinutes: entry.timeToBeatCompletelyMinutes }
      : {}),
    ...(entry.summary ? { summary: entry.summary } : {}),
  };
}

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
    queryKey: QUERY_KEYS.gameSessions(gameId ?? undefined),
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
      await invalidateSessionQueries(queryClient, undefined, {
        includeFriends: true,
      });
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
      await invalidateSessionQueries(queryClient, gameId ?? undefined);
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
      await invalidateSessionQueries(queryClient, gameId ?? undefined);
    },
  });
}
