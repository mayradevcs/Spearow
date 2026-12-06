import { useCallback, useEffect, useMemo, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./AuthContext";
import { Shell } from "./Shell";
import { HomePage } from "../features/home/HomePage";
import { ShelfPage } from "../features/shelf/ShelfPage";
import { CatalogPage } from "../features/catalog/CatalogPage";
import { ProfilePage } from "../features/profile/ProfilePage";
import { createApiClient } from "../shared/api/apiClient";
import type {
  AnalyticsDto,
  AvatarColor,
  CatalogGameDto,
  FriendActivityDto,
  PlayerProfileDto,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../shared/api/types";
import {
  mockAnalytics,
  mockCatalogGames,
  mockFriends,
  mockPlayerProfile,
  mockShelfEntries,
} from "../shared/api/mockData";

function SpearowRoutes() {
  const { accessToken, setSession } = useAuth();
  const [player, setPlayer] = useState<PlayerProfileDto>(mockPlayerProfile);
  const [catalog, setCatalog] = useState<CatalogGameDto[]>(mockCatalogGames);
  const [shelf, setShelf] = useState<ShelfEntryDto[]>(mockShelfEntries);
  const [analytics, setAnalytics] = useState<AnalyticsDto>(mockAnalytics);
  const [friends, setFriends] = useState<FriendActivityDto[]>(mockFriends);
  const [isLiveApi, setIsLiveApi] = useState(false);

  const api = useMemo(
    () =>
      createApiClient({
        baseUrl: "",
        getAccessToken: () => accessToken,
      }),
    [accessToken]
  );

  const refreshAllFromApi = useCallback(async () => {
    if (!accessToken) return;
    const [p, c, s, a, f] = await Promise.all([
      api.get<PlayerProfileDto>("/api/profile"),
      api.get<CatalogGameDto[]>("/api/catalog"),
      api.get<ShelfEntryDto[]>("/api/shelf"),
      api.get<AnalyticsDto>("/api/analytics"),
      api.get<FriendActivityDto[]>("/api/friends"),
    ]);
    setPlayer(p);
    setCatalog(c);
    setShelf(s);
    setAnalytics(a);
    setFriends(f);
    setIsLiveApi(true);
  }, [accessToken, api]);

  useEffect(() => {
    if (accessToken) {
      void refreshAllFromApi();
    }
  }, [accessToken, refreshAllFromApi]);

  // Tenta restaurar sessão via cookie HttpOnly (Refresh Token Rotation) sem usar localStorage
  useEffect(() => {
    let active = true;
    fetch("/api/auth/refresh", { method: "POST", credentials: "include" })
      .then(async (res) => {
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          accessToken: string;
          playerId: string;
          displayName: string;
          username: string;
          avatarColor: AvatarColor;
        };
        setSession(data.accessToken, {
          id: data.playerId,
          displayName: data.displayName,
          username: data.username,
          avatarColor: data.avatarColor,
        });
      })
      .catch(() => {
        // Fallback silencioso para modo preview quando API offline
      });
    return () => {
      active = false;
    };
  }, [setSession]);

  const handleRegisterSession = async (
    entryId: string,
    payload: { percentageReached: number; minutesPlayed: number | null; note: string | null }
  ) => {
    if (isLiveApi) {
      await api.post(`/api/shelf/${entryId}/sessions`, payload);
      await refreshAllFromApi();
    }
  };

  const handleCompleteGame = async (
    entryId: string,
    payload: {
      completedMainStory: boolean;
      completed100Percent: boolean;
      completionYear: number | null;
    }
  ) => {
    if (isLiveApi) {
      await api.post(`/api/shelf/${entryId}/complete`, payload);
      await refreshAllFromApi();
    }
  };

  const handleMoveStatus = async (
    entryId: string,
    status: Exclude<ShelfStatusSlug, "finalizados">
  ) => {
    if (isLiveApi) {
      await api.patch(`/api/shelf/${entryId}/status`, { status });
      await refreshAllFromApi();
    }
  };

  const handleAddToShelf = async (payload: {
    gameId: string;
    platform: string;
    status: Exclude<ShelfStatusSlug, "finalizados">;
  }) => {
    if (isLiveApi) {
      await api.post("/api/shelf", payload);
      await refreshAllFromApi();
    }
  };

  const handleUpdateProfile = async (payload: {
    displayName: string;
    username: string;
    bio: string;
    favoritePlatform: string;
    avatarColor: AvatarColor;
  }) => {
    if (isLiveApi) {
      await api.put("/api/profile", payload);
      await refreshAllFromApi();
    }
  };

  const handleToggleFriend = async (friendId: string, currentlyFriend: boolean) => {
    if (isLiveApi) {
      if (currentlyFriend) {
        await api.delete(`/api/friends/${friendId}`);
      } else {
        await api.post(`/api/friends/${friendId}`);
      }
      await refreshAllFromApi();
    }
  };

  return (
    <Shell player={player}>
      <Routes>
        <Route
          path="/"
          element={
            <HomePage
              player={player}
              shelf={shelf}
              analytics={analytics}
              friends={friends}
              onRegisterSession={handleRegisterSession}
              onStartGame={(id) => handleMoveStatus(id, "jogando-agora")}
              onAddRecommendation={(gameId) =>
                handleAddToShelf({
                  gameId,
                  platform: "PC",
                  status: "quero-jogar",
                })
              }
            />
          }
        />
        <Route
          path="/estante/:statusSlug"
          element={
            <ShelfPage
              shelf={shelf}
              analytics={analytics}
              onRegisterSession={handleRegisterSession}
              onCompleteGame={handleCompleteGame}
              onMoveStatus={handleMoveStatus}
            />
          }
        />
        <Route
          path="/catalogo"
          element={
            <CatalogPage
              catalog={catalog}
              shelf={shelf}
              onAddToShelf={handleAddToShelf}
            />
          }
        />
        <Route
          path="/perfil"
          element={
            <ProfilePage
              player={player}
              shelf={shelf}
              analytics={analytics}
              friends={friends}
              onUpdateProfile={handleUpdateProfile}
              onToggleFriend={handleToggleFriend}
              onStartGame={(id) => handleMoveStatus(id, "jogando-agora")}
              onRegisterSession={handleRegisterSession}
              onCompleteGame={handleCompleteGame}
              onMoveStatus={handleMoveStatus}
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <SpearowRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
