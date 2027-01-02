import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useOptionalAuth } from "../../app/AuthContext";
import { invalidateShelfQueries, QUERY_KEYS } from "../api/queryKeys";
import type { ShelfStatusSlug } from "../api/types";
import { fromBackendGameStatus, STATUS_TO_BACKEND } from "../lib/campaignRuns";
import { useNoticeOnError } from "../lib/notice";

export interface Dlc {
  igdbId: number;
  name: string;
  coverUrl: string | null;
  releaseYear: number | null;
}

export interface DlcMark extends Dlc {
  userGameId: string;
  gameId: string;
  runId: string;
  platform: string;
  status: ShelfStatusSlug;
  completedYear: number | null;
  totalMinutes: number;
  lastPlayedAt: string | null;
  lastCheckpointNote: string | null;
  lastSlotNumber: number;
}

type RawMark = Omit<DlcMark, "status"> & { status: number | string };

export interface SaveDlcMark {
  runId: string;
  igdbId: number;
  status: ShelfStatusSlug;
  completedYear?: number | null;
}

const MARKS_KEY = [...QUERY_KEYS.shelf, "dlcs"] as const;
const NO_MARKS: DlcMark[] = [];
const NO_DLCS: Dlc[] = [];
const DLC_FAILED = "Não foi possível carregar as DLCs.";

export function useDlcMarks(): DlcMark[] {
  const auth = useOptionalAuth();
  const isAuthenticated = Boolean(auth?.isAuthenticated);
  const query = useQuery({
    queryKey: MARKS_KEY,
    queryFn: async () => {
      const raw = await auth!.apiClient.get<{ items: RawMark[] }>("/api/shelf/dlcs");
      return (raw.items ?? []).map((mark): DlcMark => ({ ...mark, status: fromBackendGameStatus(mark.status) }));
    },
    enabled: isAuthenticated,
  });
  useNoticeOnError(query.isError, DLC_FAILED);
  return isAuthenticated ? (query.data ?? NO_MARKS) : NO_MARKS;
}

export function useGameDlcs(igdbId: number | null | undefined): Dlc[] {
  const auth = useOptionalAuth();
  const isAuthenticated = Boolean(auth?.isAuthenticated);
  const query = useQuery({
    queryKey: QUERY_KEYS.gameDlcs(igdbId),
    queryFn: async () => (await auth!.apiClient.get<{ items: Dlc[] }>(`/api/games/dlcs/${igdbId}`)).items ?? [],
    enabled: isAuthenticated && Boolean(igdbId && igdbId > 0),
    staleTime: 60 * 60 * 1000,
  });
  useNoticeOnError(query.isError, DLC_FAILED);
  return query.data ?? NO_DLCS;
}

const toCountMap = (raw: { items: { igdbId: number; total: number }[] }) =>
  new Map(raw.items.map((item) => [item.igdbId, item.total]));

export function useDlcCount(igdbId: number): number {
  const auth = useOptionalAuth();
  const isAuthenticated = Boolean(auth?.isAuthenticated);
  const query = useQuery({
    queryKey: QUERY_KEYS.dlcCounts,
    queryFn: () => auth!.apiClient.get<{ items: { igdbId: number; total: number }[] }>("/api/games/dlcs"),
    select: toCountMap,
    enabled: isAuthenticated,
    staleTime: 60 * 60 * 1000,
  });
  useNoticeOnError(query.isError, DLC_FAILED);
  return query.data?.get(igdbId) ?? 0;
}

export function useSaveDlcMark() {
  const auth = useOptionalAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ runId, igdbId, status, completedYear }: SaveDlcMark) =>
      auth!.apiClient.put(`/api/runs/${runId}/dlcs/${igdbId}`, {
        status: STATUS_TO_BACKEND[status],
        completedYear: status === "finalizados" ? (completedYear ?? null) : null,
      }),
    onSuccess: () => invalidateShelfQueries(queryClient),
  });
}

export function useRemoveDlcMark() {
  const auth = useOptionalAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ runId, igdbId }: { runId: string; igdbId: number }) =>
      auth!.apiClient.delete(`/api/runs/${runId}/dlcs/${igdbId}`),
    onSuccess: () => invalidateShelfQueries(queryClient),
  });
}
