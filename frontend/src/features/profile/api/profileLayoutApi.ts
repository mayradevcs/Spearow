import { useCallback } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useOptionalAuth } from "../../../app/AuthContext";
import { QUERY_KEYS } from "../../../shared/api/queryKeys";
import { showNotice } from "../../../shared/lib/notice";

export interface ProfileLayout {
  pinnedPlatinums: string[];
  highlightGameId: string | null;
  highlightArtUrl: string | null;
  highlightArtPosition: number;
  headerGameId: string | null;
  headerArtUrl: string | null;
}

export interface GameArt {
  url: string;
  thumbUrl: string;
}

const LAYOUT_KEY = [...QUERY_KEYS.profile, "layout"] as const;
const SAVE_DELAY_MS = 500;
const PADRAO: ProfileLayout = {
  pinnedPlatinums: [],
  highlightGameId: null,
  highlightArtUrl: null,
  highlightArtPosition: 50,
  headerGameId: null,
  headerArtUrl: null,
};
const NO_ART: GameArt[] = [];
const SAVE_FAILED = "Não foi possível salvar seu perfil. Tente de novo.";
let pendingSave: ReturnType<typeof setTimeout> | undefined;

function scheduleSave(queryClient: QueryClient, put: () => Promise<unknown>) {
  clearTimeout(pendingSave);
  pendingSave = setTimeout(() => {
    put().catch(() => {
      showNotice(SAVE_FAILED);
      return queryClient.invalidateQueries({ queryKey: LAYOUT_KEY });
    });
  }, SAVE_DELAY_MS);
}

export function useProfileLayout() {
  const auth = useOptionalAuth();
  const isAuthenticated = Boolean(auth?.isAuthenticated);
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: LAYOUT_KEY,
    queryFn: () => auth!.apiClient.get<ProfileLayout>("/api/profile/layout"),
    enabled: isAuthenticated,
    staleTime: Infinity,
  });

  const save = useCallback(
    (patch: Partial<ProfileLayout>) => {
      const current = queryClient.getQueryData<ProfileLayout>(LAYOUT_KEY);
      if (!current) {
        showNotice(SAVE_FAILED);
        void queryClient.invalidateQueries({ queryKey: LAYOUT_KEY });
        return;
      }
      const next = { ...current, ...patch };
      queryClient.setQueryData(LAYOUT_KEY, next);
      if (auth?.isAuthenticated) scheduleSave(queryClient, () => auth.apiClient.put("/api/profile/layout", next));
    },
    [auth, queryClient]
  );

  const publish = useCallback(
    async (patch: Partial<ProfileLayout> = {}) => {
      const current = queryClient.getQueryData<ProfileLayout>(LAYOUT_KEY);
      if (!current) {
        showNotice(SAVE_FAILED);
        void queryClient.invalidateQueries({ queryKey: LAYOUT_KEY });
        return;
      }
      const next = { ...current, ...patch };
      queryClient.setQueryData(LAYOUT_KEY, next);
      if (!auth?.isAuthenticated) return;
      clearTimeout(pendingSave);
      try {
        const saved = await auth.apiClient.put<ProfileLayout>("/api/profile/layout?publish=true", next);
        if (queryClient.getQueryData(LAYOUT_KEY) === next) queryClient.setQueryData(LAYOUT_KEY, saved);
      } catch {
        showNotice(SAVE_FAILED);
        await queryClient.invalidateQueries({ queryKey: LAYOUT_KEY });
      }
    },
    [auth, queryClient]
  );

  return { layout: query.data ?? PADRAO, loaded: query.data !== undefined, save, publish };
}

export function useGameArt(gameId: string | null) {
  const auth = useOptionalAuth();
  const query = useQuery({
    queryKey: [...QUERY_KEYS.profile, "art", gameId] as const,
    queryFn: () => auth!.apiClient.get<GameArt[]>(`/api/profile/layout/art/${gameId}`),
    enabled: Boolean(auth?.isAuthenticated && gameId),
    staleTime: Infinity,
  });
  return query.data ?? NO_ART;
}
