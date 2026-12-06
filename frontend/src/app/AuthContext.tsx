import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { PlayerSummaryDto } from "../shared/api/types";

interface AuthContextValue {
  accessToken: string | null;
  player: PlayerSummaryDto | null;
  setSession: (token: string | null, player: PlayerSummaryDto | null) => void;
  clearSession: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Token e estado mantidos estritamente em memória (zero localStorage/sessionStorage)
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [player, setPlayer] = useState<PlayerSummaryDto | null>(null);

  const value = useMemo<AuthContextValue>(
    () => ({
      accessToken,
      player,
      setSession: (token, nextPlayer) => {
        setAccessToken(token);
        setPlayer(nextPlayer);
      },
      clearSession: () => {
        setAccessToken(null);
        setPlayer(null);
      },
    }),
    [accessToken, player]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth deve ser usado dentro de AuthProvider");
  }
  return ctx;
}
