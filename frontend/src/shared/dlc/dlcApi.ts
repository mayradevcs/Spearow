import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useOptionalAuth } from "../../app/AuthContext";
import { invalidateShelfQueries, QUERY_KEYS } from "../api/queryKeys";
import type { ShelfStatusSlug } from "../api/types";
import { fromBackendGameStatus, STATUS_TO_BACKEND } from "../lib/campaignRuns";

export interface Dlc {
  igdbId: number;
  name: string;
  coverUrl: string | null;
  releaseYear: number | null;
}

/** A DLC marcada numa run do jogo base. */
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

/** Fica dentro da chave da estante: o que atualiza a estante atualiza as DLCs junto. */
const MARKS_KEY = [...QUERY_KEYS.shelf, "dlcs"] as const;
const NO_MARKS: DlcMark[] = [];
const NO_DLCS: Dlc[] = [];

export function useDlcMarks(): DlcMark[] {
  // A gaveta também abre fora de uma sessão logada (perfil); aí não há o que buscar.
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
  return isAuthenticated ? (query.data ?? NO_MARKS) : NO_MARKS;
}

export function useGameDlcs(igdbId: number | null | undefined): Dlc[] {
  const auth = useOptionalAuth();
  const isAuthenticated = Boolean(auth?.isAuthenticated);
  const query = useQuery({
    queryKey: ["game-dlcs", igdbId] as const,
    queryFn: async () => (await auth!.apiClient.get<{ items: Dlc[] }>(`/api/games/dlcs/${igdbId}`)).items ?? [],
    enabled: isAuthenticated && Boolean(igdbId && igdbId > 0),
    staleTime: 60 * 60 * 1000,
  });
  return query.data ?? NO_DLCS;
}

const toCountMap = (raw: { items: { igdbId: number; total: number }[] }) =>
  new Map(raw.items.map((item) => [item.igdbId, item.total]));

/** Quantas expansões o jogo tem. Uma busca só, compartilhada por todos os cards. */
export function useDlcCount(igdbId: number): number {
  const auth = useOptionalAuth();
  const isAuthenticated = Boolean(auth?.isAuthenticated);
  const query = useQuery({
    queryKey: ["game-dlc-counts"] as const,
    queryFn: () => auth!.apiClient.get<{ items: { igdbId: number; total: number }[] }>("/api/games/dlcs"),
    select: toCountMap,
    enabled: isAuthenticated,
    staleTime: 60 * 60 * 1000,
  });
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
