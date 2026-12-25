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
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../../shared/api/types";
import { fetchMyShelfWithProgression } from "../api/shelfApi";

interface UseShelfActionsParams {
  shelfProp?: ShelfEntryDto[];
  onCompleteGame?: (
    entryId: string,
    payload: {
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

  const isShelfEmpty = isAuthenticated && effectiveShelf.length === 0;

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

  /** Muda o status sem abrir modal nem navegar (edição em massa). */
  const applyEntryStatus = async (
    entry: ShelfEntryDto,
    status: ShelfStatusSlug
  ) => {
    if (status === "finalizados") {
      const platform = entry.playedPlatform ?? entry.platform;
      if (onCompleteGame) {
        await onCompleteGame(entry.id, {
          completed100Percent: false,
          completionYear: null,
          platform,
        });
      } else {
        await syncStatusViaApi(entry.gameId, status, { completionYear: null, platform });
      }
    } else if (onMoveStatus) {
      await onMoveStatus(entry.id, status);
    } else {
      await syncStatusViaApi(entry.gameId, status);
    }
  };

  return {
    effectiveShelf,
    isShelfLoading: isShelfEmpty && shelfQuery.isPending,
    isShelfError: isShelfEmpty && shelfQuery.isError,
    refetchShelf: () => void shelfQuery.refetch(),
    applyEntryStatus,
    sessionModalEntry, setSessionModalEntry,
    drawerEntry, setDrawerGameId, closeDrawer,
    completingEntry, setCompletingEntry,
    pausingEntry, setPausingEntry,
    handleOpenPauseModal,
    handleConfirmPause,
    handleConfirmCompletion,
    handleCardMoveStatus,
  };
}
