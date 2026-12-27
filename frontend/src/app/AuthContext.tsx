import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  createApiClient,
  type ApiClient,
  type FetchLike,
} from "../shared/api/apiClient";
import type {
  AuthTokenResponseDto,
  LoginRequestDto,
  PlayerSummaryDto,
  RegisterRequestDto,
} from "../shared/api/types";
import {
  loginRequest,
  logoutRequest,
  registerRequest,
  toPlayerSummary,
} from "../features/auth/api/authApi";

export type AuthModalMode = "login" | "register";

interface AuthContextValue {
  accessToken: string | null;
  player: PlayerSummaryDto | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  apiClient: ApiClient;
  setSession: (token: string | null, player: PlayerSummaryDto | null) => void;
  clearSession: () => void;
  login: (payload: LoginRequestDto) => Promise<AuthTokenResponseDto>;
  register: (payload: RegisterRequestDto) => Promise<void>;
  logout: () => Promise<void>;
  authModalOpen: boolean;
  authModalMode: AuthModalMode;
  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: ReactNode;
  disableAutoRefresh?: boolean;
  fetchImpl?: FetchLike;
}

export function AuthProvider({
  children,
  disableAutoRefresh = false,
  fetchImpl,
}: AuthProviderProps) {
  const queryClient = useQueryClient();

  // Token e estado mantidos estritamente em memória (zero localStorage/sessionStorage)
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [player, setPlayer] = useState<PlayerSummaryDto | null>(null);
  const [isInitializing, setIsInitializing] = useState(!disableAutoRefresh);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>("login");

  const accessTokenRef = useRef<string | null>(null);
  const playerIdRef = useRef<string | null>(null);

  const setSession = useCallback(
    (token: string | null, nextPlayer: PlayerSummaryDto | null) => {
      if (!token || !nextPlayer) {
        accessTokenRef.current = null;
        playerIdRef.current = null;
        setAccessToken(null);
        setPlayer(null);
        return;
      }
      accessTokenRef.current = token;
      playerIdRef.current = nextPlayer.id;
      setAccessToken(token);
      setPlayer(nextPlayer);
    },
    []
  );

  const clearSession = useCallback(() => {
    // O cache pertence à conta que está saindo (as chaves não são por usuário).
    if (accessTokenRef.current) queryClient.clear();
    accessTokenRef.current = null;
    playerIdRef.current = null;
    setAccessToken(null);
    setPlayer(null);
  }, [queryClient]);

  const apiClientRef = useRef<ApiClient | null>(null);
  if (!apiClientRef.current) {
    apiClientRef.current = createApiClient({
      baseUrl: "",
      getAccessToken: () => accessTokenRef.current,
      onTokenRefreshed: (data) => {
        // Outra aba pode ter entrado com outra conta: o cache desta é da anterior.
        const switched =
          playerIdRef.current !== null && playerIdRef.current !== data.playerId;
        setSession(data.accessToken, toPlayerSummary(data));
        if (switched) void queryClient.resetQueries();
        return !switched;
      },
      onAuthFailed: () => {
        clearSession();
      },
      fetchImpl,
    });
  }
  const apiClient = apiClientRef.current;

  useEffect(() => {
    if (disableAutoRefresh) {
      setIsInitializing(false);
      return;
    }

    let active = true;
    void apiClient
      .refreshToken()
      .then((res) => {
        if (active && !res) {
          clearSession();
        }
      })
      .catch(() => {
        if (active) {
          clearSession();
        }
      })
      .finally(() => {
        if (active) {
          setIsInitializing(false);
        }
      });

    return () => {
      active = false;
    };
  }, [apiClient, clearSession, disableAutoRefresh]);

  const login = useCallback(
    async (payload: LoginRequestDto) => {
      const data = await loginRequest(payload, fetchImpl);
      setSession(data.accessToken, toPlayerSummary(data));
      return data;
    },
    [fetchImpl, setSession]
  );

  const register = useCallback(
    async (payload: RegisterRequestDto) => {
      await registerRequest(payload, fetchImpl);
    },
    [fetchImpl]
  );

  const logout = useCallback(async () => {
    try {
      await apiClient.runAfterRefresh(() => logoutRequest(fetchImpl));
    } finally {
      clearSession();
    }
  }, [apiClient, clearSession, fetchImpl]);

  const openAuthModal = useCallback((mode: AuthModalMode = "login") => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const isAuthenticated = player !== null && accessToken !== null;

  const value = useMemo<AuthContextValue>(
    () => ({
      accessToken,
      player,
      isAuthenticated,
      isInitializing,
      apiClient,
      setSession,
      clearSession,
      login,
      register,
      logout,
      authModalOpen,
      authModalMode,
      openAuthModal,
      closeAuthModal,
    }),
    [
      accessToken,
      player,
      isAuthenticated,
      isInitializing,
      apiClient,
      setSession,
      clearSession,
      login,
      register,
      logout,
      authModalOpen,
      authModalMode,
      openAuthModal,
      closeAuthModal,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth deve ser usado dentro de AuthProvider");
  }
  return ctx;
}
