import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import { updateShelfStatusRequest } from "../../../shared/api/campaignRunsApi";
import {
  QUERY_KEYS,
  invalidateShelfQueries,
} from "../../../shared/api/queryKeys";
import type {
  PlayerProgressionSummary,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../../shared/api/types";
import { fetchMyShelfWithProgression } from "../api/shelfApi";

interface UseShelfActionsParams {
  shelfProp?: ShelfEntryDto[];
  progressionProp?: PlayerProgressionSummary | null;
  onCompleteGame?: (
    entryId: string,
    payload: {
      completedMainStory: boolean;
      completed100Percent: boolean;
      completionYear: number | null;
      platform?: string;
    }
  ) => Promise<void>;
  onMoveStatus?: (
    entryId: string,
    status: Exclude<ShelfStatusSlug, "finalizados">,
    options?: {
      checkpointNote?: string | null;
      platform?: string;
      playedPlatform?: string | null;
      completionYear?: number | null;
    }
  ) => Promise<void>;
  onExitAbandoned: () => void;
}

export function useShelfActions({
  shelfProp,
  progressionProp,
  onCompleteGame,
  onMoveStatus,
  onExitAbandoned,
}: UseShelfActionsParams) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { apiClient, isAuthenticated, openAuthModal } = useAuth();

  const [sessionModalEntry, setSessionModalEntry] = useState<ShelfEntryDto | null>(null);
  const [drawerGameId, setDrawerGameId] = useState<string | null>(null);
  const [completingEntry, setCompletingEntry] = useState<ShelfEntryDto | null>(null);
  const [pausingEntry, setPausingEntry] = useState<ShelfEntryDto | null>(null);

  const syncStatusViaApi = async (
    gameId: string,
    status: ShelfStatusSlug,
    options?: Parameters<typeof updateShelfStatusRequest>[3]
  ) => {
    await updateShelfStatusRequest(apiClient, gameId, status, options);
    await invalidateShelfQueries(queryClient);
  };

  const shelfQuery = useQuery({
    queryKey: QUERY_KEYS.shelf,
    queryFn: () => fetchMyShelfWithProgression(apiClient),
    enabled: isAuthenticated,
  });

  const effectiveShelf = useMemo(
    () => (isAuthenticated ? (shelfQuery.data?.items ?? shelfProp ?? []) : (shelfProp ?? [])),
    [isAuthenticated, shelfQuery.data, shelfProp]
  );

  const effectiveProgression = useMemo(
    () =>
      isAuthenticated
        ? (shelfQuery.data?.progression ?? progressionProp ?? null)
        : (progressionProp ?? null),
    [isAuthenticated, shelfQuery.data, progressionProp]
  );

  const drawerEntry = useMemo(
    () => effectiveShelf.find((item) => item.gameId === drawerGameId) ?? null,
    [effectiveShelf, drawerGameId]
  );

  const requestedGameId = searchParams.get("game");
  useEffect(() => {
    if (!requestedGameId) return;
    const match = effectiveShelf.find(
      (item) => item.gameId === requestedGameId || item.id === requestedGameId
    );
    if (match) {
      setDrawerGameId(match.gameId);
    }
  }, [requestedGameId, effectiveShelf]);

  const closeDrawer = () => {
    setDrawerGameId(null);
    if (searchParams.has("game")) {
      const next = new URLSearchParams(searchParams);
      next.delete("game");
      setSearchParams(next, { replace: true });
    }
  };

  const handleOpenCompleteModal = (entry: ShelfEntryDto) => {
    if (!isAuthenticated && !onCompleteGame) return openAuthModal("login");
    setCompletingEntry(entry);
  };

  const handleOpenPauseModal = (entry: ShelfEntryDto) => {
    if (!isAuthenticated && !onMoveStatus) return openAuthModal("login");
    setPausingEntry(entry);
  };

  const handleConfirmPause = async (
    entry: ShelfEntryDto,
    payload: { checkpointNote: string | null }
  ) => {
    const wasAlreadyPaused = entry.status === "pausados";
    if (onMoveStatus) {
      await onMoveStatus(entry.id, "pausados", {
        checkpointNote: payload.checkpointNote,
      });
    } else {
      await syncStatusViaApi(entry.gameId, "pausados", {
        checkpointNote: payload.checkpointNote,
      });
    }

    if (!wasAlreadyPaused) {
      onExitAbandoned();
      navigate("/estante/pausados");
    }
  };

  const handleConfirmCompletion = async (
    entry: ShelfEntryDto,
    payload: { completionYear: number | null; platform: string }
  ) => {
    const wasAlreadyCompleted = entry.status === "finalizados";
    if (onCompleteGame) {
      await onCompleteGame(entry.id, {
        completedMainStory: true,
        completed100Percent: false,
        completionYear: payload.completionYear,
        platform: payload.platform,
      });
    } else {
      await syncStatusViaApi(entry.gameId, "finalizados", {
        completionYear: payload.completionYear,
        platform: payload.platform,
      });
    }

    if (!wasAlreadyCompleted) {
      onExitAbandoned();
      navigate("/estante/zerados");
    }
  };

  const handleCardMoveStatus = async (
    entry: ShelfEntryDto,
    nextStatus: ShelfStatusSlug
  ) => {
    if (nextStatus === "finalizados") {
      handleOpenCompleteModal(entry);
      return;
    }
    if (nextStatus === "pausados") {
      handleOpenPauseModal(entry);
      return;
    }

    const nonCompleted = nextStatus as Exclude<ShelfStatusSlug, "finalizados">;
    if (onMoveStatus) {
      await onMoveStatus(entry.id, nonCompleted);
    } else if (isAuthenticated) {
      await syncStatusViaApi(entry.gameId, nonCompleted);
    } else {
      openAuthModal("login");
    }
  };

  const handleCardUpdatePlatform = async (
    entry: ShelfEntryDto,
    playedPlatform: string
  ) => {
    const completionYear =
      entry.completionYear ?? entry.completion?.completionYear ?? null;

    if (onMoveStatus && entry.status !== "finalizados") {
      await onMoveStatus(entry.id, entry.status, {
        platform: playedPlatform,
        playedPlatform,
      });
      return;
    }

    if (onCompleteGame && entry.status === "finalizados") {
      await onCompleteGame(entry.id, {
        completedMainStory: true,
        completed100Percent: false,
        completionYear,
        platform: playedPlatform,
      });
      return;
    }

    if (isAuthenticated) {
      await syncStatusViaApi(entry.gameId, entry.status, {
        completionYear,
        platform: playedPlatform,
        playedPlatform,
      });
      return;
    }

    openAuthModal("login");
  };

  return {
    effectiveShelf,
    effectiveProgression,
    sessionModalEntry, setSessionModalEntry,
    drawerEntry, setDrawerGameId, closeDrawer,
    completingEntry, setCompletingEntry,
    pausingEntry, setPausingEntry,
    handleOpenCompleteModal,
    handleOpenPauseModal,
    handleConfirmPause,
    handleConfirmCompletion,
    handleCardMoveStatus,
    handleCardUpdatePlatform,
  };
}
