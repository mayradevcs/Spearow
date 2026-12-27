import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../app/AuthContext";
import { QUERY_KEYS } from "./queryKeys";
import type { CatalogFranchiseDto } from "./types";

/** Franquias do catálogo; `query` já deve chegar com debounce. */
export function useFranchiseSearch(query: string, enabled: boolean) {
  const { apiClient } = useAuth();
  const trimmed = query.trim();
  return useQuery({
    queryKey: QUERY_KEYS.franchises(trimmed),
    queryFn: ({ signal }) => {
      const qs = trimmed ? `?q=${encodeURIComponent(trimmed)}` : "";
      return apiClient.get<CatalogFranchiseDto[]>(`/api/catalog/franchises${qs}`, { signal });
    },
    enabled,
    staleTime: 5 * 60_000,
    retry: false,
  });
}
