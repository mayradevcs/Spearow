import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router";
import { AuthProvider } from "../../src/app/AuthContext";
import { NotificationsBell } from "../../src/features/notifications/components/NotificationsBell";
import { PublicProfilePage } from "../../src/features/profile/PublicProfilePage";
import type { FetchLike } from "../../src/shared/api/apiClient";
import type {
  NotificationsResponseDto,
  PublicProfileDto,
} from "../../src/shared/api/types";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderWithAuth(
  ui: React.ReactElement,
  fetchImpl: FetchLike,
  initialEntry = "/perfil/lucas"
) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider fetchImpl={fetchImpl}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/perfil/:username" element={ui} />
            <Route path="*" element={ui} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

const AUTH_RESPONSE = {
  accessToken: "jwt-token",
  playerId: "0193748a-0000-7000-8000-000000000001",
  displayName: "Mayra Silva",
  username: "mayra",
  avatarUrl: null,
};

const BASE_PUBLIC_PROFILE: PublicProfileDto = {
  id: "0193748a-0000-7000-8000-000000000002",
  displayName: "Lucas Andrade",
  username: "lucas",
  avatarUrl: null,
  bio: "Explorando RPGs.",
  favoritePlatform: "PS5",
  favoriteGenre: "Action RPG",
  createdAtUtc: "2026-01-10T12:00:00Z",
  totalGamesCount: 2,
  lastSessionAtUtc: "2026-12-20T18:00:00Z",
  ownedPlatforms: ["PS5", "PC"],
  friendsCount: 12,
  favorites: {
    favoriteGame: {
      id: "g-fav",
      title: "Bloodborne",
      coverUrl: null,
    },
    favoriteFranchise: {
      slug: "soulsborne",
      name: "Soulsborne",
      coverUrl: null,
    },
    guiltyPleasure: {
      id: "g-gp",
      title: "Dragon's Dogma",
      coverUrl: null,
    },
  },
  archetypes: {
    primary: {
      code: "sadico",
      label: "Sádico",
      rarity: "epico",
      rarityLabel: "Épico",
      score: 18,
      reason: "4 de 10 zeradas foram em Soulslikes.",
      exampleGames: [],
    },
    secondary: [],
    isCalibrating: false,
    completedRunsCount: 10,
    minimumCompletedRunsRequired: 8,
  },
  telemetrySummary: {
    totalSessions: 14,
    playingCount: 2,
    playedThisWeekCount: 1,
    wantToPlayCount: 5,
    completedCount: 10,
    replayedCount: 2,
    abandonedOrPausedCount: 3,
    favoriteGenre: {
      name: "Action RPG",
      sharePct: 60,
      count: 6,
    },
    mostReplayedFranchise: {
      name: "Dark Souls",
      campaignsCount: 3,
    },
    platformsCount: 3,
    genres: [
      { name: "Action RPG", sharePct: 60, count: 6 },
      { name: "Metroidvania", sharePct: 20, count: 2 },
    ],
    platforms: [
      { name: "PS5", sharePct: 70, count: 7 },
      { name: "PC", sharePct: 30, count: 3 },
    ],
  },
  playingNow: {
    gameId: "0193748a-1000-7000-8000-000000000099",
    title: "Elden Ring",
    coverUrl: null,
    platform: "PS5",
    sessionCount: 3,
    lastActivityAtUtc: "2026-12-20T18:00:00Z",
  },
  friendshipStatus: "None",
  friendshipId: null,
  canViewFullProfile: false,
  canViewFriends: false,
};

describe("PublicProfilePage e NotificationsBell", () => {
  test("quando canViewFullProfile=false, não dispara fetch para /sessions nem /shelf e exibe Acesso restrito", async () => {
    const requestedUrls: string[] = [];

    const fetchMock: FetchLike = async (input) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.endsWith("/api/auth/refresh")) return jsonResponse(AUTH_RESPONSE);
      if (url.endsWith("/api/profiles/lucas")) {
        return jsonResponse(BASE_PUBLIC_PROFILE);
      }
      return jsonResponse({}, 404);
    };

    renderWithAuth(
      <PublicProfilePage username="lucas" />,
      fetchMock,
      "/perfil/lucas"
    );

    expect(await screen.findByText("Lucas Andrade")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Adicionar amigo" })).toBeInTheDocument();
    expect(screen.getByTestId("profile-playing-now-card")).toHaveTextContent(
      "Elden Ring"
    );
    expect(screen.getByTestId("profile-footer-meta")).toHaveTextContent(
      "12 amigos"
    );

    // Visão geral exibe Favoritos, Arquétipo e Telemetria sem heatmap de 28 dias
    expect(screen.getByText("Favoritos")).toBeInTheDocument();
    expect(screen.getByText("Bloodborne")).toBeInTheDocument();
    expect(screen.getByText("Soulsborne")).toBeInTheDocument();
    expect(screen.getByText("Dragon's Dogma")).toBeInTheDocument();
    expect(screen.getByTestId("bento-archetype-primary")).toHaveTextContent("Sádico");
    expect(screen.getByTestId("bento-telemetry")).toBeInTheDocument();
    expect(
      within(screen.getByTestId("telemetry-genre-platform")).getByText("Action RPG")
    ).toBeInTheDocument();
    expect(screen.queryByTestId("activity-matrix")).not.toBeInTheDocument();

    // Aba Sessões bloqueada
    fireEvent.click(screen.getByRole("button", { name: /Sessões/i }));
    expect(await screen.findByText("Acesso restrito")).toBeInTheDocument();

    // Aba Estante bloqueada
    fireEvent.click(screen.getByRole("button", { name: /Estante/i }));
    expect(await screen.findByText("Acesso restrito")).toBeInTheDocument();

    // Nem aba nem caixa Quero Jogar aparecem para não-amigo
    expect(
      screen.queryByRole("button", { name: /Quero Jogar/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("profile-want-to-play-box")
    ).not.toBeInTheDocument();

    // Aba Amigos bloqueada
    fireEvent.click(screen.getByRole("button", { name: /^Amigos/i }));
    expect(await screen.findByText("Acesso restrito")).toBeInTheDocument();

    expect(
      requestedUrls.some((u) => u.includes("/api/profiles/lucas/sessions"))
    ).toBe(false);
    expect(
      requestedUrls.some((u) => u.includes("/api/profiles/lucas/shelf"))
    ).toBe(false);
    expect(
      requestedUrls.some((u) => u.includes("/api/profiles/lucas/friends"))
    ).toBe(false);
  });

  test("exibe # FAVORITOS com placeholders e ARQUÉTIPOS em calibração mesmo quando perfil público não possui favoritos", async () => {
    const fetchMock: FetchLike = async (input) => {
      const url = String(input);
      if (url.endsWith("/api/auth/refresh")) return jsonResponse(AUTH_RESPONSE);
      if (url.endsWith("/api/profiles/lucas")) {
        return jsonResponse({
          ...BASE_PUBLIC_PROFILE,
          favoritePlatform: null,
          favorites: {
            favoriteGame: null,
            favoriteFranchise: null,
            guiltyPleasure: null,
          },
          archetypes: {
            primary: null,
            secondary: [],
            isCalibrating: true,
            completedRunsCount: 3,
            minimumCompletedRunsRequired: 8,
          },
        });
      }
      return jsonResponse({}, 404);
    };

    renderWithAuth(
      <PublicProfilePage username="lucas" />,
      fetchMock,
      "/perfil/lucas"
    );

    expect(await screen.findByText("Favoritos")).toBeInTheDocument();
    expect(screen.getAllByText("Não definido").length).toBeGreaterThanOrEqual(3);
    expect(screen.getByTestId("bento-archetypes-empty")).toHaveTextContent(
      "Em calibração"
    );
  });

  test("ao aceitar pedido IncomingPending no perfil, destrava Sessões e Estante somente leitura", async () => {
    let accepted = false;

    const fetchMock: FetchLike = async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();

      if (url.endsWith("/api/auth/refresh")) return jsonResponse(AUTH_RESPONSE);
      if (url.endsWith("/api/friends/requests/req-1/accept") && method === "POST") {
        accepted = true;
        return jsonResponse({
          id: "req-1",
          requesterId: BASE_PUBLIC_PROFILE.id,
          addresseeId: AUTH_RESPONSE.playerId,
          status: "Accepted",
          createdAtUtc: "2026-12-20T10:00:00Z",
          respondedAtUtc: "2026-12-20T12:00:00Z",
        });
      }
      if (url.endsWith("/api/profiles/lucas")) {
        return jsonResponse({
          ...BASE_PUBLIC_PROFILE,
          friendshipStatus: accepted ? "Accepted" : "IncomingPending",
          friendshipId: "req-1",
          canViewFullProfile: accepted,
          canViewFriends: accepted,
        });
      }
      if (url.endsWith("/api/profiles/lucas/sessions")) {
        return jsonResponse({
          todayDate: "2026-12-22",
          totalSessions: 1,
          totalMinutes: 60,
          sessions: [
            {
              id: "s-1",
              shelfEntryId: "ug-1",
              gameId: "g-1",
              gameTitle: "Elden Ring",
              gameCoverUrl: null,
              platform: "PS5",
              minutesPlayed: 60,
              note: "Explorando Leyndell",
              sessionDate: "2026-12-21",
              playedAtUtc: "2026-12-21T18:00:00Z",
            },
          ],
        });
      }
      if (url.endsWith("/api/profiles/lucas/shelf")) {
        return jsonResponse({
          items: [
            {
              gameId: "g-1",
              igdbId: 119133,
              title: "Elden Ring",
              slug: "elden-ring",
              coverUrl: null,
              status: 1,
              lastCheckpointNote: "Explorando Leyndell",
              updatedAt: "2026-12-21T18:00:00Z",
              releaseYear: 2022,
              genres: ["Action RPG"],
              totalMinutes: 60,
              sessionCount: 1,
              platform: "PS5",
              runs: [
                {
                  id: "r-1",
                  platform: "PS5",
                  status: 1,
                  completionTier: 0,
                  isReplay: false,
                },
              ],
            },
          ],
          progression: null,
        });
      }
      if (url.endsWith("/api/profiles/lucas/friends")) {
        return jsonResponse({
          totalFriends: 1,
          friends: [
            {
              id: "f-1",
              displayName: "Beatriz Costa",
              username: "bia",
              avatarUrl: null,
              favoritePlatform: "Switch",
              playingNowTitle: "Hollow Knight",
              friendshipStatus: "None",
              friendshipId: null,
            },
          ],
        });
      }
      return jsonResponse({});
    };

    renderWithAuth(
      <PublicProfilePage username="lucas" />,
      fetchMock,
      "/perfil/lucas?aba=estante"
    );

    expect(await screen.findByText("Acesso restrito")).toBeInTheDocument();

    const acceptBtn = screen.getAllByRole("button", { name: "Aceitar" })[0]!;
    fireEvent.click(acceptBtn);

    const shelf = await screen.findByTestId("public-profile-shelf");
    expect(within(shelf).getByText("Elden Ring")).toBeInTheDocument();
    expect(
      within(shelf).queryByRole("button", { name: /Registrar Sessão/i })
    ).not.toBeInTheDocument();
    expect(
      within(shelf).queryByRole("button", { name: /Ver save slots/i })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Sessões/i }));
    const timeline = await screen.findByTestId("sessions-timeline");
    expect(within(timeline).getByText(/Explorando Leyndell/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Amigos/i }));
    const friendsView = await screen.findByTestId("public-profile-friends");
    expect(within(friendsView).getByText("Beatriz Costa")).toBeInTheDocument();
    expect(within(friendsView).getByText(/Hollow Knight/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Visão geral/i }));
    expect(screen.queryByTestId("activity-matrix")).not.toBeInTheDocument();

    // Não existe aba Quero Jogar; a caixa # BACKLOG / Quero Jogar aparece na Visão geral para amigo Accepted mesmo com (0)
    expect(
      screen.queryByRole("button", { name: /Quero Jogar/i })
    ).not.toBeInTheDocument();
    const wantBox = await screen.findByTestId("profile-want-to-play-box");
    expect(within(wantBox).getByText("Quero Jogar (0)")).toBeInTheDocument();
    expect(within(wantBox).getByText("Nenhum jogo na fila.")).toBeInTheDocument();
  });

  test("para amigo Accepted com jogos em Quero Jogar, exibe caixa na Visão geral somente leitura", async () => {
    const fetchMock: FetchLike = async (input) => {
      const url = String(input);
      if (url.endsWith("/api/auth/refresh")) return jsonResponse(AUTH_RESPONSE);
      if (url.endsWith("/api/profiles/lucas")) {
        return jsonResponse({
          ...BASE_PUBLIC_PROFILE,
          friendshipStatus: "Accepted",
          friendshipId: "req-1",
          canViewFullProfile: true,
          canViewFriends: true,
        });
      }
      if (url.endsWith("/api/profiles/lucas/sessions")) {
        return jsonResponse({
          todayDate: "2026-12-22",
          totalSessions: 0,
          totalMinutes: 0,
          sessions: [],
        });
      }
      if (url.endsWith("/api/profiles/lucas/shelf")) {
        return jsonResponse({
          items: [
            {
              gameId: "g-want-1",
              igdbId: 14593,
              title: "Hollow Knight",
              slug: "hollow-knight",
              coverUrl: null,
              status: 0,
              updatedAt: "2026-12-21T18:00:00Z",
              releaseYear: 2017,
              platform: "PC",
              runs: [],
            },
          ],
          progression: null,
        });
      }
      if (url.endsWith("/api/profiles/lucas/friends")) {
        return jsonResponse({ totalFriends: 0, friends: [] });
      }
      return jsonResponse({});
    };

    renderWithAuth(
      <PublicProfilePage username="lucas" />,
      fetchMock,
      "/perfil/lucas"
    );

    const wantBox = await screen.findByTestId("profile-want-to-play-box");
    await waitFor(() => {
      expect(within(wantBox).getByText("Quero Jogar (1)")).toBeInTheDocument();
    });
    expect(within(wantBox).getByText("Hollow Knight")).toBeInTheDocument();
    expect(
      within(wantBox).queryByRole("button", { name: /Iniciar/i })
    ).not.toBeInTheDocument();
    expect(
      within(wantBox).queryByRole("link", { name: /Ver todos/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Quero Jogar/i })
    ).not.toBeInTheDocument();
  });

  test("NotificationsBell exibe contador apenas > 0, ações inline e recarrega em visibilitychange", async () => {
    let notifCalls = 0;
    let payload: NotificationsResponseDto = {
      unreadCount: 2,
      items: [
        {
          id: "n-1",
          type: "FriendRequestReceived",
          referenceId: "req-9",
          actorUserId: "u-9",
          actorDisplayName: "Beatriz Costa",
          actorUsername: "bia",
          actorAvatarUrl: null,
          isRead: false,
          createdAtUtc: "2026-12-22T09:00:00Z",
          canRespond: true,
        },
        {
          id: "n-2",
          type: "FriendRequestAccepted",
          referenceId: "req-8",
          actorUserId: "u-8",
          actorDisplayName: "Lucas Andrade",
          actorUsername: "lucas",
          actorAvatarUrl: null,
          isRead: false,
          createdAtUtc: "2026-12-22T08:00:00Z",
          canRespond: false,
        },
      ],
    };

    const fetchMock: FetchLike = async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();

      if (url.endsWith("/api/auth/refresh")) return jsonResponse(AUTH_RESPONSE);
      if (url.endsWith("/api/notifications") && method === "GET") {
        notifCalls += 1;
        return jsonResponse(payload);
      }
      if (url.endsWith("/api/notifications/read-all") && method === "PATCH") {
        payload = {
          unreadCount: 0,
          items: payload.items.map((item) => ({ ...item, isRead: true })),
        };
        return new Response(null, { status: 204 });
      }
      return jsonResponse({});
    };

    renderWithAuth(<NotificationsBell />, fetchMock, "/");

    const badge = await screen.findByTestId("notifications-unread-count");
    expect(badge).toHaveTextContent("2");

    fireEvent.click(screen.getByRole("button", { name: "Notificações" }));
    const popover = await screen.findByTestId("notifications-popover");
    expect(within(popover).getByText("Beatriz Costa")).toBeInTheDocument();
    expect(within(popover).getByRole("button", { name: "Aceitar" })).toBeInTheDocument();
    expect(within(popover).getByRole("button", { name: "Recusar" })).toBeInTheDocument();

    fireEvent.click(
      within(popover).getByRole("button", { name: /Marcar todas como lidas/i })
    );

    await waitFor(() => {
      expect(
        screen.queryByTestId("notifications-unread-count")
      ).not.toBeInTheDocument();
    });

    const callsBeforeVisibility = notifCalls;
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });
    document.dispatchEvent(new Event("visibilitychange"));

    await waitFor(() => {
      expect(notifCalls).toBeGreaterThan(callsBeforeVisibility);
    });
  });
});
