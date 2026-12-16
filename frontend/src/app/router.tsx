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
import {
  fetchDiscoverGames,
  searchIgdbGamesLive,
} from "../features/games/api/gamesApi";
import { LandingPage } from "../features/landing";
import { LogSessionModal } from "../features/sessions";
import { HomePage } from "../features/home/HomePage";
import { ShelfPage } from "../features/shelf";
import {
  addGameToShelfRequest,
  fetchMyShelfWithProgression,
  updateShelfStatusRequest,
} from "../features/shelf/api/shelfApi";
import { CatalogPage } from "../features/catalog/CatalogPage";
import { ProfilePage } from "../features/profile/ProfilePage";
import { ApiError } from "../shared/api/apiClient";
import { HudBootLoader } from "../shared/ui/HudBootLoader";
import type {
  AnalyticsDto,
  AvatarColor,
  CatalogGameDto,
  CompletionTier,
  FriendActivityDto,
  PlayerProfileDto,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../shared/api/types";

const EMPTY_ANALYTICS: AnalyticsDto = {
  todayDate: new Date().toISOString().slice(0, 10),
  countsByStatus: {
    "jogando-agora": 0,
    "quero-jogar": 0,
    pausados: 0,
    finalizados: 0,
    abandonados: 0,
  },
  totalGames: 0,
  totalMinutes: 0,
  totalSessions: 0,
  averageMinutesPerSession: 0,
  activeAverageProgressPct: 0,
  completionRatePct: 0,
  dominantGenre: null,
  todaySummary: { date: "", totalMinutes: 0, gameTitles: [] },
  yesterdaySummary: { date: "", totalMinutes: 0, gameTitles: [] },
  genreDistribution: [],
  platformDistribution: [],
  sessionRhythm: [],
  recentSessions: [],
  recommendation: null,
};

export function AppRouter() {
  const {
    accessToken,
    apiClient,
    isAuthenticated,
    isInitializing,
    logout,
    openAuthModal,
    player: sessionPlayer,
    setSession,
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
    retry: false,
  });

  const catalogQuery = useQuery({
    queryKey: ["catalog"],
    queryFn: () => apiClient.get<CatalogGameDto[]>("/api/catalog"),
    enabled: isAuthenticated,
    retry: false,
  });

  const shelfQuery = useQuery({
    queryKey: ["shelf"],
    queryFn: () => fetchMyShelfWithProgression(apiClient),
    enabled: isAuthenticated,
    retry: false,
  });

  const analyticsQuery = useQuery({
    queryKey: ["analytics"],
    queryFn: () => apiClient.get<AnalyticsDto>("/api/analytics"),
    enabled: isAuthenticated,
    retry: false,
  });

  const friendsQuery = useQuery({
    queryKey: ["friends"],
    queryFn: () => apiClient.get<FriendActivityDto[]>("/api/friends"),
    enabled: isAuthenticated,
    retry: false,
  });

  if (isInitializing) {
    return <HudBootLoader />;
  }

  const invalidateDashboard = async () => {
    await queryClient.invalidateQueries();
  };

  const activePlayer: PlayerProfileDto | null =
    isAuthenticated && sessionPlayer
      ? (profileQuery.data ?? {
          ...sessionPlayer,
          avatarUrl: sessionPlayer.avatarUrl ?? null,
          email: "",
          emailConfirmed: true,
          bio: null,
          favoritePlatform: null,
          isPublicProfile: true,
          favoriteGenre: null,
        })
      : null;

  const catalog = isAuthenticated ? (catalogQuery.data ?? []) : [];
  const shelf = isAuthenticated ? (shelfQuery.data?.items ?? []) : [];
  const shelfProgression = isAuthenticated
    ? (shelfQuery.data?.progression ?? null)
    : null;
  const analytics = isAuthenticated
    ? (analyticsQuery.data ?? EMPTY_ANALYTICS)
    : EMPTY_ANALYTICS;
  const friends = isAuthenticated ? (friendsQuery.data ?? []) : [];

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
      platform?: string;
    }
  ) => {
    if (!isAuthenticated) return;
    try {
      await apiClient.post(`/api/shelf/${entryId}/complete`, payload);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        await updateShelfStatusRequest(apiClient, entryId, "finalizados", {
          completionYear: payload.completionYear,
          platform: payload.platform,
        });
      } else {
        throw err;
      }
    }
    await invalidateDashboard();
  };

  const handleMoveStatus = async (
    entryId: string,
    status: Exclude<ShelfStatusSlug, "finalizados">,
    options?: { checkpointNote?: string | null }
  ) => {
    if (!isAuthenticated) return;
    await updateShelfStatusRequest(apiClient, entryId, status, options);
    await invalidateDashboard();
  };

  const handleAddToShelf = async (payload: {
    gameId: string;
    game?: CatalogGameDto;
    platform: string;
    status: ShelfStatusSlug;
    completionYear?: number | null;
    completionTier?: CompletionTier;
    checkpointNote?: string | null;
  }) => {
    if (!isAuthenticated) {
      openAuthModal("register");
      return;
    }
    const game = payload.game ?? catalog.find((item) => item.id === payload.gameId);
    if (!game) {
      throw new Error("Jogo não encontrado no catálogo.");
    }
    await addGameToShelfRequest(
      apiClient,
      game,
      payload.status,
      payload.platform,
      payload.completionYear,
      payload.checkpointNote,
      payload.completionTier
    );
    await invalidateDashboard();
  };

  const handleUpdateProfile = async (payload: {
    displayName: string;
    bio: string;
    favoritePlatform: string;
    avatarColor: AvatarColor;
    avatarUrl: string | null;
  }) => {
    if (!isAuthenticated) return;
    const updated = await apiClient.put<PlayerProfileDto>("/api/profile", payload);
    if (updated && accessToken) {
      setSession(accessToken, {
        id: updated.id,
        displayName: updated.displayName,
        username: updated.username,
        avatarColor: updated.avatarColor,
        avatarUrl: updated.avatarUrl ?? null,
      });
      queryClient.setQueryData(["profile"], updated);
    }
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

    await addGameToShelfRequest(apiClient, game, "quero-jogar");
    await invalidateDashboard();
  };

  const handleOpenLogSessionFromPalette = (game: CatalogGameDto) => {
    setCommandPaletteOpen(false);

    if (!isAuthenticated) {
      openAuthModal("login");
      return;
    }

    const existing = shelf.find((entry) => entry.gameId === game.id);
    if (existing) {
      if (existing.status === "finalizados") {
        return;
      }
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
      platforms: game.officialPlatforms ?? [],
      themes: game.themes ?? [],
      gameModes: game.gameModes ?? [],
      platform: game.availableShelfPlatforms[0] ?? "PC",
      status: "quero-jogar",
      percentageReached: 0,
      totalMinutes: 0,
      sessionCount: 0,
      lastSessionDate: null,
      lastNote: null,
      lastCheckpointNote: null,
      completion: null,
      replayCount: 0,
      runs: [],
      logs: [],
    });
  };

  return (
    <>
      <Shell
        player={isAuthenticated ? activePlayer : null}
        isAuthenticated={isAuthenticated}
        onOpenLogin={() => openAuthModal("login")}
        onOpenRegister={() => openAuthModal("register")}
        onLogout={logout}
        onOpenCommandPalette={
          isAuthenticated ? () => setCommandPaletteOpen(true) : undefined
        }
      >
        <Routes>
          <Route
            path="/"
            element={
              isAuthenticated && activePlayer ? (
                <HomePage
                  player={activePlayer}
                  shelf={shelf}
                  analytics={analytics}
                  friends={friends}
                  progression={shelfProgression}
                  onRegisterSession={handleRegisterSession}
                  onStartGame={(id) => handleMoveStatus(id, "jogando-agora")}
                  onAddRecommendation={(gameId) =>
                    handleAddToShelf({
                      gameId,
                      platform: "PC",
                      status: "quero-jogar",
                    })
                  }
                  onCompleteGame={handleCompleteGame}
                  onOpenLogSession={(entry) => {
                    if (entry.status === "finalizados") return;
                    setQuickLogNeedsShelfCreate(null);
                    setQuickLogEntry(entry);
                  }}
                  onOpenCommandPalette={() => setCommandPaletteOpen(true)}
                />
              ) : (
                <LandingPage
                  onOpenRegister={() => openAuthModal("register")}
                  onOpenLogin={() => openAuthModal("login")}
                />
              )
            }
          />
          <Route
            path="/estante"
            element={
              isAuthenticated ? (
                <ShelfPage
                  shelf={shelf}
                  progression={shelfProgression}
                  analytics={analytics}
                  onCompleteGame={handleCompleteGame}
                />
              ) : (
                <Navigate to="/login?returnTo=/estante/jogando-agora" replace />
              )
            }
          />
          <Route
            path="/estante/:statusSlug"
            element={
              isAuthenticated ? (
                <ShelfPage
                  shelf={shelf}
                  progression={shelfProgression}
                  analytics={analytics}
                  onCompleteGame={handleCompleteGame}
                />
              ) : (
                <Navigate to="/login?returnTo=/estante/jogando-agora" replace />
              )
            }
          />
          <Route
            path="/catalogo"
            element={
              <CatalogPage
                catalog={catalog}
                shelf={shelf}
                onAddToShelf={handleAddToShelf}
                onSearchIgdb={(q) => searchIgdbGamesLive(apiClient, q)}
                onDiscoverGames={() => fetchDiscoverGames(apiClient)}
              />
            }
          />
          <Route
            path="/perfil"
            element={
              isAuthenticated && activePlayer ? (
                <ProfilePage
                  player={activePlayer}
                  shelf={shelf}
                  analytics={analytics}
                  friends={friends}
                  progression={shelfProgression}
                  onUpdateProfile={handleUpdateProfile}
                  onToggleFriend={handleToggleFriend}
                  onStartGame={(id) => handleMoveStatus(id, "jogando-agora")}
                  onRegisterSession={handleRegisterSession}
                  onCompleteGame={handleCompleteGame}
                  onMoveStatus={handleMoveStatus}
                  onOpenLogSession={(entry) => {
                    if (entry.status === "finalizados") return;
                    setQuickLogNeedsShelfCreate(null);
                    setQuickLogEntry(entry);
                  }}
                />
              ) : (
                <Navigate to="/login?returnTo=/perfil" replace />
              )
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

      {isAuthenticated && (
        <>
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
                    const created = await addGameToShelfRequest(
                      apiClient,
                      quickLogNeedsShelfCreate,
                      "quero-jogar"
                    );
                    return created.id;
                  }
                : undefined
            }
          />
        </>
      )}

      <AuthModal />
    </>
  );
}
