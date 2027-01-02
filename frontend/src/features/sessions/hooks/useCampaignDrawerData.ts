import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import { ApiError } from "../../../shared/api/apiClient";
import {
  deleteCampaignRunRequest,
  registerReplayRequest,
  updateCampaignRunRequest,
  updateShelfStatusRequest,
} from "../../../shared/api/campaignRunsApi";
import { invalidateSessionQueries } from "../../../shared/api/queryKeys";
import type {
  CampaignRun,
  ShelfEntryDto,
  ShelfStatusSlug,
  UpdateSessionRequestDto,
} from "../../../shared/api/types";
import {
  useDeleteSessionMutation,
  useGameSessionsQuery,
  useUpdateSessionMutation,
} from "../api/sessionsApi";
import {
  patchShelfCacheAfterRunDelete,
  patchShelfCacheAfterRunUpdate,
  type ReplayPayload,
  type UpdateRunPayload,
} from "../lib/campaignDrawerHelpers";

interface UseDrawerCallbacks {
  entry: ShelfEntryDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGameRemoved?: (gameId: string, message: string) => void;
  onChangeStatus?: (
    entry: ShelfEntryDto,
    nextStatus: ShelfStatusSlug
  ) => Promise<void> | void;
}

export function useCampaignDrawerData({
  entry,
  open,
  onOpenChange,
  onGameRemoved,
  onChangeStatus: onChangeStatusProp,
}: UseDrawerCallbacks) {
  const { apiClient } = useAuth();
  const queryClient = useQueryClient();
  const gameId = entry?.gameId ?? null;
  const sessionsQuery = useGameSessionsQuery(gameId, open);
  const updateMutation = useUpdateSessionMutation(gameId);
  const deleteMutation = useDeleteSessionMutation(gameId);
  const [localRuns, setLocalRuns] = useState<CampaignRun[] | null>(null);

  useEffect(() => {
    setLocalRuns(null);
  }, [entry?.id, open]);

  const data = sessionsQuery.data;
  const sessions = data?.sessions ?? [];
  const lastCheckpointNote =
    data?.lastCheckpointNote ??
    entry?.lastCheckpointNote ??
    entry?.lastNote ??
    null;

  const errorMessage =
    sessionsQuery.error instanceof ApiError
      ? sessionsQuery.error.message
      : sessionsQuery.error
        ? "Não foi possível carregar os save slots desta campanha."
        : null;

  return {
    runs: localRuns ?? entry?.runs ?? [],
    sessions,
    lastCheckpointNote,
    isLoading: sessionsQuery.isLoading && !data,
    errorMessage,
    onRetry: () => {
      void sessionsQuery.refetch();
    },
    isMutating: updateMutation.isPending || deleteMutation.isPending,
    onSaveEdit: async (sessionId: string, payload: UpdateSessionRequestDto) => {
      await updateMutation.mutateAsync({ sessionId, payload });
    },
    onConfirmDelete: async (sessionId: string) => {
      await deleteMutation.mutateAsync(sessionId);
    },
    onRegisterReplay: async (userGameId: string, payload: ReplayPayload) => {
      const res = await registerReplayRequest(apiClient, userGameId, payload);
      setLocalRuns(res.runs);
      await invalidateSessionQueries(queryClient, gameId ?? undefined);
    },
    onUpdateRun: async (
      _userGameId: string,
      runId: string,
      payload: UpdateRunPayload
    ) => {
      const res = await updateCampaignRunRequest(apiClient, runId, payload);
      setLocalRuns(res.runs);
      patchShelfCacheAfterRunUpdate(queryClient, res);
      await invalidateSessionQueries(queryClient, gameId ?? undefined);
    },
    onDeleteRun: async (_userGameId: string, runId: string) => {
      const res = await deleteCampaignRunRequest(apiClient, runId);
      patchShelfCacheAfterRunDelete(queryClient, res);
      if (res.userGameDeleted || res.runs.length === 0) {
        onOpenChange(false);
        onGameRemoved?.(
          res.gameId,
          "Run e jogo removidos da estante. XP recalculado."
        );
      } else {
        setLocalRuns(res.runs);
      }
      await invalidateSessionQueries(queryClient, gameId ?? undefined);
    },
    onChangeStatus: async (
      targetEntry: ShelfEntryDto,
      nextStatus: ShelfStatusSlug
    ) => {
      if (onChangeStatusProp) {
        await onChangeStatusProp(targetEntry, nextStatus);
        return;
      }
      await updateShelfStatusRequest(apiClient, targetEntry.gameId, nextStatus);
      await invalidateSessionQueries(queryClient, gameId ?? undefined);
    },
  };
}
