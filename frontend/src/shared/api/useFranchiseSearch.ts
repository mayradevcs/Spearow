import { useQuery } from "@tanstack/react-query";
import { useOptionalAuth } from "../../app/AuthContext";
import { QUERY_KEYS } from "./queryKeys";
import type { CatalogFranchiseDto } from "./types";

export function useFranchiseSearch(query: string, enabled: boolean) {
  const auth = useOptionalAuth();
  const trimmed = query.trim();
  return useQuery({
    queryKey: QUERY_KEYS.franchises(trimmed),
    queryFn: ({ signal }) => {
      const qs = trimmed ? `?q=${encodeURIComponent(trimmed)}` : "";
      return auth!.apiClient.get<CatalogFranchiseDto[]>(`/api/catalog/franchises${qs}`, { signal });
    },
    enabled: enabled && Boolean(auth),
    staleTime: 5 * 60_000,
    retry: false,
  });
}
