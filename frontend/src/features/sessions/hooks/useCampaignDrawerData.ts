import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useOptionalAuth } from "../../../app/AuthContext";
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
  mapLogsToSessions,
  patchShelfCacheAfterRunDelete,
  patchShelfCacheAfterRunUpdate,
  type ReplayPayload,
  type UpdateRunPayload,
} from "../lib/campaignDrawerHelpers";

interface UseDrawerCallbacks {
  entry: ShelfEntryDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRegisterReplay?: (
    userGameId: string,
    payload: ReplayPayload
  ) => Promise<CampaignRun[] | void>;
  onUpdateRun?: (
    userGameId: string,
    runId: string,
    payload: UpdateRunPayload
  ) => Promise<CampaignRun[] | void>;
  onGameRemoved?: (gameId: string, message: string) => void;
  onChangeStatus?: (
    entry: ShelfEntryDto,
    nextStatus: ShelfStatusSlug
  ) => Promise<void> | void;
}

export function useConnectedCampaignDrawer({
  entry,
  open,
  onOpenChange,
  onRegisterReplay: onRegisterReplayProp,
  onUpdateRun: onUpdateRunProp,
  onGameRemoved,
  onChangeStatus: onChangeStatusProp,
}: UseDrawerCallbacks) {
  const { apiClient } = useOptionalAuth()!;
  const queryClient = useQueryClient();
  const gameId = entry?.gameId ?? null;
  const sessionsQuery = useGameSessionsQuery(gameId, open);
  const updateMutation = useUpdateSessionMutation(gameId);
  const deleteMutation = useDeleteSessionMutation(gameId);
  const [localRuns, setLocalRuns] = useState<CampaignRun[] | null>(null);

  useEffect(() => {
    setLocalRuns(null);
  }, [entry?.id, open]);

  const fallbackSessions = useMemo(
    () => (entry ? mapLogsToSessions(entry) : []),
    [entry]
  );

  const data = sessionsQuery.data;
  const sessions = data?.sessions ?? fallbackSessions;
  const totalMinutes = data?.totalMinutes ?? entry?.totalMinutes ?? 0;
  const sessionCount = data?.sessionCount ?? entry?.sessionCount ?? 0;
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
    totalMinutes,
    sessionCount,
    lastCheckpointNote,
    isLoading: sessionsQuery.isLoading && !data,
    errorMessage,
    onRetry: () => {
      void sessionsQuery.refetch();
    },
    isMutating: updateMutation.isPending || deleteMutation.isPending,
    canMutate: true,
    canMutateRuns: true,
    onSaveEdit: async (sessionId: string, payload: UpdateSessionRequestDto) => {
      await updateMutation.mutateAsync({ sessionId, payload });
    },
    onConfirmDelete: async (sessionId: string) => {
      await deleteMutation.mutateAsync(sessionId);
    },
    onRegisterReplay: async (userGameId: string, payload: ReplayPayload) => {
      if (onRegisterReplayProp) {
        const updated = await onRegisterReplayProp(userGameId, payload);
        if (Array.isArray(updated)) setLocalRuns(updated);
        return;
      }
      const res = await registerReplayRequest(apiClient, userGameId, payload);
      setLocalRuns(res.runs);
      await invalidateSessionQueries(queryClient, gameId ?? undefined);
    },
    onUpdateRun: async (
      userGameId: string,
      runId: string,
      payload: UpdateRunPayload
    ) => {
      if (onUpdateRunProp) {
        const updated = await onUpdateRunProp(userGameId, runId, payload);
        if (Array.isArray(updated)) setLocalRuns(updated);
        return;
      }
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

export function useStandaloneCampaignDrawer({
  entry,
  open,
  onRegisterReplay,
  onUpdateRun,
  onChangeStatus,
}: UseDrawerCallbacks) {
  const [localRuns, setLocalRuns] = useState<CampaignRun[] | null>(null);

  useEffect(() => {
    setLocalRuns(null);
  }, [entry?.id, open]);

  const fallbackSessions = useMemo(
    () => (entry ? mapLogsToSessions(entry) : []),
    [entry]
  );

  return {
    runs: localRuns ?? entry?.runs ?? [],
    sessions: fallbackSessions,
    totalMinutes: entry?.totalMinutes ?? 0,
    sessionCount: entry?.sessionCount ?? fallbackSessions.length,
    lastCheckpointNote:
      entry?.lastCheckpointNote ?? entry?.lastNote ?? null,
    isLoading: false,
    errorMessage: null,
    onRetry: undefined,
    isMutating: false,
    canMutate: false,
    canMutateRuns: Boolean(onRegisterReplay || onUpdateRun),
    onSaveEdit: async () => {},
    onConfirmDelete: async () => {},
    onRegisterReplay: onRegisterReplay
      ? async (userGameId: string, payload: ReplayPayload) => {
          const updated = await onRegisterReplay(userGameId, payload);
          if (Array.isArray(updated)) setLocalRuns(updated);
        }
      : undefined,
    onUpdateRun: onUpdateRun
      ? async (userGameId: string, runId: string, payload: UpdateRunPayload) => {
          const updated = await onUpdateRun(userGameId, runId, payload);
          if (Array.isArray(updated)) setLocalRuns(updated);
        }
      : undefined,
    onDeleteRun: undefined,
    onChangeStatus,
  };
}
