import { useState } from "react";
import { Navigate, Route, Routes } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./AuthContext";
import { Shell } from "./Shell";
import {
  AuthModal,
  AuthPage,
  ConfirmEmailPage,
} from "../features/auth";
import { FeedPage } from "../features/feed";
import { CommandPalette } from "../features/games";
import { LogSessionModal } from "../features/sessions";
import { HomePage } from "../features/home/HomePage";
import { ShelfPage } from "../features/shelf";
import { CatalogPage } from "../features/catalog/CatalogPage";
import { ProfilePage } from "../features/profile/ProfilePage";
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

export function AppRouter() {
  const {
    apiClient,
    isAuthenticated,
    logout,
    openAuthModal,
    player: sessionPlayer,
  } = useAuth();
  const queryClient = useQueryClient();
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [quickLogEntry, setQuickLogEntry] = useState<ShelfEntryDto | null>(null);
  const [quickLogNeedsShelfCreate, setQuickLogNeedsShelfCreate] =
    useState<CatalogGameDto | null>(null);

  const profileQuery = useQuery({
    queryKey: ["profile"],
    queryFn: () => apiClient.get<PlayerProfileDto>("/api/profile"),
    enabled: isAuthenticated,
  });

  const catalogQuery = useQuery({
    queryKey: ["catalog"],
    queryFn: () => apiClient.get<CatalogGameDto[]>("/api/catalog"),
    enabled: isAuthenticated,
  });

  const shelfQuery = useQuery({
    queryKey: ["shelf"],
    queryFn: () => apiClient.get<ShelfEntryDto[]>("/api/shelf"),
    enabled: isAuthenticated,
  });

  const analyticsQuery = useQuery({
    queryKey: ["analytics"],
    queryFn: () => apiClient.get<AnalyticsDto>("/api/analytics"),
    enabled: isAuthenticated,
  });

  const friendsQuery = useQuery({
    queryKey: ["friends"],
    queryFn: () => apiClient.get<FriendActivityDto[]>("/api/friends"),
    enabled: isAuthenticated,
  });

  const invalidateDashboard = async () => {
    await queryClient.invalidateQueries();
  };

  // Fallback silencioso para mockData.ts apenas quando o visitante não estiver autenticado
  const player: PlayerProfileDto = isAuthenticated
    ? profileQuery.data ?? {
        ...mockPlayerProfile,
        ...(sessionPlayer ?? {}),
      }
    : mockPlayerProfile;

  const catalog = isAuthenticated ? (catalogQuery.data ?? []) : mockCatalogGames;
  const shelf = isAuthenticated ? (shelfQuery.data ?? []) : mockShelfEntries;
  const analytics = isAuthenticated
    ? (analyticsQuery.data ?? mockAnalytics)
    : mockAnalytics;
  const friends = isAuthenticated ? (friendsQuery.data ?? []) : mockFriends;

  const handleRegisterSession = async (
    entryId: string,
    payload: {
      percentageReached: number;
      minutesPlayed: number | null;
      note: string | null;
    }
  ) => {
    if (!isAuthenticated) return;
    await apiClient.post(`/api/shelf/${entryId}/sessions`, payload);
    await invalidateDashboard();
  };

  const handleCompleteGame = async (
    entryId: string,
    payload: {
      completedMainStory: boolean;
      completed100Percent: boolean;
      completionYear: number | null;
    }
  ) => {
    if (!isAuthenticated) return;
    await apiClient.post(`/api/shelf/${entryId}/complete`, payload);
    await invalidateDashboard();
  };

  const handleMoveStatus = async (
    entryId: string,
    status: Exclude<ShelfStatusSlug, "finalizados">
  ) => {
    if (!isAuthenticated) return;
    await apiClient.patch(`/api/shelf/${entryId}/status`, { status });
    await invalidateDashboard();
  };

  const handleAddToShelf = async (payload: {
    gameId: string;
    platform: string;
    status: Exclude<ShelfStatusSlug, "finalizados">;
  }) => {
    if (!isAuthenticated) return;
    await apiClient.post("/api/shelf", payload);
    await invalidateDashboard();
  };

  const handleUpdateProfile = async (payload: {
    displayName: string;
    username: string;
    bio: string;
    favoritePlatform: string;
    avatarColor: AvatarColor;
  }) => {
    if (!isAuthenticated) return;
    await apiClient.put("/api/profile", payload);
    await invalidateDashboard();
  };

  const handleToggleFriend = async (
    friendId: string,
    currentlyFriend: boolean
  ) => {
    if (!isAuthenticated) return;
    if (currentlyFriend) {
      await apiClient.delete(`/api/friends/${friendId}`);
    } else {
      await apiClient.post(`/api/friends/${friendId}`);
    }
    await invalidateDashboard();
  };

  const handleAddToWantToPlayFromPalette = async (game: CatalogGameDto) => {
    if (!isAuthenticated) {
      setCommandPaletteOpen(false);
      openAuthModal("login");
      return;
    }

    await handleAddToShelf({
      gameId: game.id,
      platform: game.availableShelfPlatforms[0] ?? "PC",
      status: "quero-jogar",
    });
  };

  const handleOpenLogSessionFromPalette = (game: CatalogGameDto) => {
    setCommandPaletteOpen(false);

    if (!isAuthenticated) {
      openAuthModal("login");
      return;
    }

    const existing = shelf.find((entry) => entry.gameId === game.id);
    if (existing) {
      setQuickLogNeedsShelfCreate(null);
      setQuickLogEntry(existing);
      return;
    }

    setQuickLogNeedsShelfCreate(game);
    setQuickLogEntry({
      id: `pending-${game.id}`,
      gameId: game.id,
      title: game.title,
      coverUrl: game.coverUrl,
      releaseYear: game.releaseYear,
      genres: game.genres,
      platform: game.availableShelfPlatforms[0] ?? "PC",
      status: "quero-jogar",
      percentageReached: 0,
      totalMinutes: 0,
      sessionCount: 0,
      lastSessionDate: null,
      lastNote: null,
      lastCheckpointNote: null,
      completion: null,
      logs: [],
    });
  };

  return (
    <>
      <Shell
        player={player}
        isAuthenticated={isAuthenticated}
        onOpenLogin={() => openAuthModal("login")}
        onLogout={logout}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
      >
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
            path="/estante"
            element={<Navigate to="/estante/jogando-agora" replace />}
          />
          <Route
            path="/estante/:statusSlug"
            element={
              <ShelfPage
                shelf={shelf}
                analytics={analytics}
                onCompleteGame={handleCompleteGame}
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
          <Route path="/feed" element={<FeedPage />} />
          <Route path="/login" element={<AuthPage initialMode="login" />} />
          <Route
            path="/register"
            element={<AuthPage initialMode="register" />}
          />
          <Route path="/confirm-email" element={<ConfirmEmailPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Shell>

      <CommandPalette
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
        shelf={shelf}
        onAddToWantToPlay={handleAddToWantToPlayFromPalette}
        onOpenLogSession={handleOpenLogSessionFromPalette}
      />

      <LogSessionModal
        entry={quickLogEntry}
        open={Boolean(quickLogEntry)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setQuickLogEntry(null);
            setQuickLogNeedsShelfCreate(null);
          }
        }}
        onBeforeSubmit={
          quickLogNeedsShelfCreate
            ? async () => {
                const created = await apiClient.post<ShelfEntryDto>(
                  "/api/shelf",
                  {
                    gameId: quickLogNeedsShelfCreate.id,
                    platform:
                      quickLogNeedsShelfCreate.availableShelfPlatforms[0] ?? "PC",
                    status: "quero-jogar",
                  }
                );
                return created.id;
              }
            : undefined
        }
      />

      <AuthModal />
    </>
  );
}
