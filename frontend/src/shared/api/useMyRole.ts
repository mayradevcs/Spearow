import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../app/AuthContext";
import type { UserRole } from "../lib/roles";
import { QUERY_KEYS } from "./queryKeys";
import type { PlayerProfileDto } from "./types";

/** O cargo de quem está logado, do mesmo perfil que o site já carrega. */
export function useMyRole(): UserRole {
  const { apiClient, isAuthenticated } = useAuth();
  const { data } = useQuery({
    queryKey: QUERY_KEYS.profile,
    queryFn: () => apiClient.get<PlayerProfileDto>("/api/profile"),
    enabled: isAuthenticated,
    retry: false,
  });
  if (!isAuthenticated || data?.twoFactorRequired) return "Player";
  return data?.role ?? "Player";
}
