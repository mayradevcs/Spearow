import { describe, expect, test } from "bun:test";
import { fireEvent, render as renderBare, renderHook, screen, waitFor, within } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { AuthProvider } from "../../src/app/AuthContext";
import { MemoryRouter } from "react-router";
import { QueryProvider } from "../../src/app/QueryProvider";
import { ProfilePage } from "../../src/features/profile/ProfilePage";
import { useHeaderArt } from "../../src/features/profile/components/ProfileHeaderArt";
import type { UpdateProfilePayload } from "../../src/features/profile/api/profileApi";
import { ProfileWantToPlayBox } from "../../src/features/profile/components/ProfileWantToPlayBox";
import { FriendActions } from "../../src/features/profile/components/FriendActions";
import { ProfileTelemetryCard } from "../../src/features/profile/components/ProfileTelemetryCard";
import {
  buildDiaryYearGroups,
  countDiaryRunsThatFit,
} from "../../src/features/profile/lib/completedDiary";
import { RANK_CATALOG } from "../../src/shared/constants/ranks";
import type {
  PlayerProfileDto,
  PlayerProgressionSummary,
  ShelfEntryDto,
} from "../../src/shared/api/types";
import {
  mockAnalytics,
  mockFriends,
  mockPlayerProfile,
  mockShelfEntries,
} from "../fixtures/mockData";

const offlineFetch = async (input: RequestInfo | URL) =>
  input.toString().endsWith("/sessions")
    ? Response.json({ sessions: [], lastCheckpointNote: null })
    : new Response("{}", { status: 404 });

const SignedOutProviders = ({ children }: { children: ReactNode }) => (
  <QueryProvider>
    <AuthProvider disableAutoRefresh fetchImpl={offlineFetch}>{children}</AuthProvider>
  </QueryProvider>
);

const render = (ui: React.ReactElement) => renderBare(ui, { wrapper: SignedOutProviders });

function renderProfile(
  initialEntry: string,
  onUpdateProfile: (payload: UpdateProfilePayload) => Promise<void> = async () => {},
  extraProps: {
    player?: PlayerProfileDto;
    shelf?: ShelfEntryDto[];
    progression?: PlayerProgressionSummary | null;
    isShelfLoading?: boolean;
  } = {}
) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ProfilePage
        player={extraProps.player ?? mockPlayerProfile}
        shelf={extraProps.shelf ?? mockShelfEntries}
        analytics={mockAnalytics}
        friends={mockFriends}
        progression={extraProps.progression}
        isShelfLoading={extraProps.isShelfLoading}
        onUpdateProfile={onUpdateProfile}
        onToggleFriend={async () => {}}
        onStartGame={async () => {}}
        onCompleteGame={async () => {}}
        onMoveStatus={async () => {}}
      />
    </MemoryRouter>
  );
}

describe("ProfilePage (/perfil) — Bento Grid HUD e Editor Completo", () => {
  test("visão geral mostra identidade, plataforma principal, amigos, arquétipos, telemetria e destaques da estante", () => {
    renderProfile("/perfil");

    expect(screen.getByText("Mayra Silva")).toBeInTheDocument();
    expect(screen.getByText("@mayra")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Editar perfil" })).toBeInTheDocument();
    expect(screen.getByTestId("profile-primary-platform-badge")).toHaveTextContent("PC");
    expect(screen.getByTestId("favorite-platform-card")).toHaveTextContent("Plataforma favorita");
    expect(screen.getByTestId("favorite-platform-card")).toHaveTextContent("PC");
    expect(screen.getByRole("button", { name: /Amigos\s*\(1\)/ })).toBeInTheDocument();

    expect(screen.getByTestId("bento-archetypes")).toBeInTheDocument();
    expect(screen.getByTestId("bento-telemetry")).toBeInTheDocument();
    expect(screen.getByTestId("activity-matrix")).toBeInTheDocument();
    expect(screen.getByTestId("bento-shelf-highlights")).toBeInTheDocument();
    expect(within(screen.getByTestId("bento-shelf-highlights")).getAllByText("Elden Ring").length).toBeGreaterThan(0);
    expect(within(screen.getByTestId("bento-recent-completed")).getByText("Hollow Knight")).toBeInTheDocument();
  });

  test("a arte do topo tenta salvar sozinha só uma vez quando o servidor recusa", async () => {
    const saves: string[] = [];
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/api/auth/refresh")) return json({ accessToken: "t", playerId: "p", username: "u", displayName: "U" });
      if (url.includes("/layout/art/")) return json([{ url: "https://cdn2.steamgriddb.com/hero/a.png", thumbUrl: "a" }]);
      if (init?.method === "PUT") {
        saves.push(url);
        await new Promise((resolve) => setTimeout(resolve, 10));
        return json({}, 429);
      }
      return json({ headerGameId: null, headerArtUrl: null });
    };
    renderHook(() => useHeaderArt("jogo", null, undefined), {
      wrapper: ({ children }: { children: ReactNode }) =>
        createElement(QueryProvider, null, createElement(AuthProvider, { fetchImpl, children })),
    });

    await waitFor(() => expect(saves.length).toBeGreaterThan(0));
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(saves).toHaveLength(1);
  });

  test("ProfileWantToPlayBox lista todos os jogos da fila com Iniciar e título que leva à estante", () => {
    const template = mockShelfEntries.find(
      (entry) => entry.status === "quero-jogar"
    )!;
    const wantToPlayList = Array.from({ length: 5 }, (_, index) => ({
      ...template,
      id: `backlog-${index + 1}`,
      title: `Jogo da fila ${index + 1}`,
    }));

    render(
      <MemoryRouter>
        <ProfileWantToPlayBox
          wantToPlayList={wantToPlayList}
          onStartGame={async () => {}}
        />
      </MemoryRouter>
    );

    expect(screen.getByText("Jogo da fila 1")).toBeInTheDocument();
    expect(screen.getByText("Jogo da fila 5")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Iniciar / })).toHaveLength(5);
    expect(
      screen.getByRole("link", { name: /Quero Jogar/ })
    ).toHaveAttribute("href", "/estante/quero-jogar");
  });

  test("limita as campanhas do diário ao espaço disponível e conta cabeçalhos de ano", () => {
    const sourceGroup = buildDiaryYearGroups(mockShelfEntries).find(
      (group) => group.items.length > 0
    )!;
    const sourceItem = sourceGroup.items[0]!;
    const firstGroup = {
      ...sourceGroup,
      totalInYear: 4,
      items: Array.from({ length: 4 }, (_, index) => ({
        ...sourceItem,
        runNumber: index + 1,
      })),
    };
    const secondGroup = {
      ...firstGroup,
      key: "2025",
      label: "2025",
      items: [firstGroup.items[0]!],
    };

    expect(
      countDiaryRunsThatFit([firstGroup], 28 + 68 * 2, 68, 28)
    ).toBe(2);
    expect(
      countDiaryRunsThatFit(
        [firstGroup, secondGroup],
        28 + 68 * 3 + 28 + 68,
        68,
        28
      )
    ).toBe(4);
  });

  test("telemetria mostra os números da estante e as abas de gêneros e dias da semana", () => {
    const shelf = mockShelfEntries.map((entry) =>
      entry.title === "Hollow Knight" ? { ...entry, replayCount: 2 } : entry
    );

    render(
      <MemoryRouter>
        <ProfileTelemetryCard
          shelf={shelf}
          analytics={{
            ...mockAnalytics,
            genreDistribution: [
              ...mockAnalytics.genreDistribution,
              { name: "Action", gameCount: 1, totalMinutes: 120, sharePct: 8 },
              { name: "Roguelike", gameCount: 1, totalMinutes: 90, sharePct: 5 },
            ],
            platformDistribution: [
              ...mockAnalytics.platformDistribution,
              { name: "X360", gameCount: 1, totalMinutes: 120, sharePct: 8 },
              { name: "Emulador", gameCount: 1, totalMinutes: 90, sharePct: 5 },
            ],
          }}
          playingCount={1}
          completedCount={1}
        />
      </MemoryRouter>
    );

    const featuredMetrics = screen.getByTestId("telemetry-featured-metrics");
    expect(within(featuredMetrics).getByText("Cadastrados")).toBeInTheDocument();
    expect(within(featuredMetrics).getByText("Sessão média")).toBeInTheDocument();
    const distribution = screen.getByTestId("telemetry-genre-platform");
    expect(within(distribution).getByText("Roguelike")).toBeInTheDocument();
    fireEvent.click(within(distribution).getByRole("button", { name: "Dias da semana" }));
    expect(within(distribution).getByText("Segunda")).toBeInTheDocument();
  });

  test("o lápis edita nome, bio e plataforma favorita na própria tela e salva ao concluir", async () => {
    const submitted: UpdateProfilePayload[] = [];
    renderProfile("/perfil", async (payload) => {
      submitted.push(payload);
    });

    fireEvent.click(screen.getByRole("button", { name: "Editar perfil" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Enviar foto de perfil")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Mayra HUD" },
    });
    fireEvent.change(screen.getByLabelText("Bio"), {
      target: { value: "Zerando RPGs clássicos sem pressa." },
    });
    fireEvent.change(screen.getByRole("combobox", { name: /Plataforma favorita/ }), {
      target: { value: "Switch" },
    });
    fireEvent.click(screen.getByRole("button", { name: "PS4" }));

    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => {
      expect(submitted).toHaveLength(1);
    });

    expect(submitted[0]).toEqual({
      displayName: "Mayra HUD",
      bio: "Zerando RPGs clássicos sem pressa.",
      favoritePlatform: "Switch",
      avatarUrl: null,
      ownedPlatforms: ["PS4"],
    });

    expect(
      await screen.findByText(/Perfil atualizado com sucesso!/i)
    ).toBeInTheDocument();
  });

  test("se salvar falhar, a edição volta aberta com o que foi digitado", async () => {
    renderProfile("/perfil", async () => {
      throw new Error("Muitas tentativas.");
    });

    fireEvent.click(screen.getByRole("button", { name: "Editar perfil" }));
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Mayra HUD" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Muitas tentativas.");
    expect(screen.getByLabelText("Nome")).toHaveValue("Mayra HUD");
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.getByText("Mayra Silva")).toBeInTheDocument();
  });

  test("aba Sessões (?aba=sessoes) renderiza a timeline sem porcentagens", () => {
    const { container } = renderProfile("/perfil?aba=sessoes");

    const timeline = screen.getByTestId("sessions-timeline");
    expect(timeline).toBeInTheDocument();
    expect(within(timeline).getByText("Clair Obscur: Expedition 33")).toBeInTheDocument();
    expect(screen.getByText("1h 30m")).toBeInTheDocument();
    expect(
      screen.getByText(/Ato II — combate por turnos incrível\./)
    ).toBeInTheDocument();

    expect(container.textContent).not.toMatch(/%/);
  });

  test("aba Amigos exibe quantidade, avatares com iniciais, atividade abaixo do nome e a comunidade para descobrir", () => {
    renderProfile("/perfil?aba=amigos");

    const friendsTab = document.getElementById("amigos")!;
    expect(within(friendsTab).getByRole("heading", { name: /^Amigos\s*1$/ })).toBeInTheDocument();
    expect(within(friendsTab).getByText("LA")).toBeInTheDocument();
    expect(within(friendsTab).getByText("Elden Ring")).toBeInTheDocument();
    expect(within(friendsTab).queryByRole("button", { name: "Amigo" })).not.toBeInTheDocument();

    expect(within(friendsTab).getByRole("heading", { name: /Descobrir na comunidade/ })).toBeInTheDocument();
    expect(within(friendsTab).getByText("BC")).toBeInTheDocument();
    expect(within(friendsTab).getByText("Hollow Knight")).toBeInTheDocument();
    expect(within(friendsTab).getAllByRole("button", { name: "Adicionar" }).length).toBeGreaterThan(0);

    expect(friendsTab.textContent).not.toMatch(/%/);
  });

  test("visão geral do perfil exibe Diário de Campanhas Zeradas agrupado por ano com múltiplas runs, Sem data e link para /estante?status=zerado", () => {
    const multiCompletedShelf: ShelfEntryDto[] = [
      ...mockShelfEntries,
      {
        ...mockShelfEntries[2]!,
        id: "0193748a-2000-7000-8000-000000000088",
        gameId: "0193748a-1000-7000-8000-000000000088",
        title: "Resident Evil 4",
        developer: "Capcom",
        platform: "PC",
        playedPlatform: "PC",
        status: "finalizados",
        totalMinutes: 1400,
        sessionCount: 0,
        lastNote: null,
        lastCheckpointNote: null,
        replayCount: 1,
        runs: [
          {
            id: "run-re4-ps2",
            platform: "PS2",
            status: "finalizados",
            completionTier: "MainStory",
            completedYear: 2011,
            isReplay: false,
          },
          {
            id: "run-re4-pc",
            platform: "PC",
            status: "finalizados",
            completionTier: "Platinum",
            completedYear: 2021,
            isReplay: true,
          },
        ],
      },
      {
        ...mockShelfEntries[2]!,
        id: "0193748a-2000-7000-8000-000000000099",
        gameId: "0193748a-1000-7000-8000-000000000099",
        title: "Chrono Trigger",
        developer: "Square",
        platform: "SNES",
        playedPlatform: "SNES",
        status: "finalizados",
        completionYear: null,
        completion: null,
        runs: [
          {
            id: "run-ct-snes",
            platform: "SNES",
            status: "finalizados",
            completionTier: "Explorer",
            completedYear: null,
            isReplay: false,
          },
        ],
      },
    ];

    render(
      <MemoryRouter initialEntries={["/perfil"]}>
        <ProfilePage
          player={mockPlayerProfile}
          shelf={multiCompletedShelf}
          analytics={mockAnalytics}
          friends={mockFriends}
          onUpdateProfile={async () => {}}
          onToggleFriend={async () => {}}
          onStartGame={async () => {}}
          onCompleteGame={async () => {}}
          onMoveStatus={async () => {}}
        />
      </MemoryRouter>
    );

    const diary = screen.getByTestId("bento-recent-completed");
    expect(diary).toHaveTextContent(/Diário de Campanhas →\s*4/);
    expect(
      within(diary).getByTestId("diary-year-group-2026")
    ).toHaveTextContent("Hollow Knight");
    expect(
      within(diary).getByTestId("diary-year-group-2021")
    ).toHaveTextContent("Resident Evil 4");
    expect(
      within(diary).getByTestId("diary-year-group-2011")
    ).toHaveTextContent("Resident Evil 4");
    expect(
      within(diary).getByTestId("diary-year-group-sem-data")
    ).toHaveTextContent("Chrono Trigger");

    const link = within(diary).getByRole("link", {
      name: /Diário de Campanhas/,
    });
    expect(link).toHaveAttribute("href", "/estante?status=zerado");

    fireEvent.click(
      within(diary).getByRole("button", {
        name: /Abrir diário completo \(4 zerados\)/i,
      })
    );
    const modal = screen.getByTestId("completed-diary-modal");
    expect(modal).toHaveTextContent("Diário de Jogos Zerados");
    expect(within(modal).getByTestId("diary-modal-counter")).toHaveTextContent(
      "4 campanhas"
    );

    const yearSelect = within(modal).getByLabelText(
      "Filtrar diário completo por ano"
    );
    fireEvent.change(yearSelect, { target: { value: "2021" } });
    expect(within(modal).getByTestId("diary-modal-counter")).toHaveTextContent(
      "1 campanha em 2021"
    );
    expect(
      within(modal).getByTestId("diary-modal-group-2021")
    ).toHaveTextContent("Resident Evil 4");
    expect(
      within(modal).queryByTestId("diary-modal-group-2011")
    ).not.toBeInTheDocument();

    fireEvent.change(yearSelect, { target: { value: "todos" } });
    expect(
      within(modal).getByTestId("diary-modal-group-2011")
    ).toHaveTextContent("PS2");
    expect(
      within(modal).getByTestId("diary-modal-group-sem-data")
    ).toHaveTextContent("Sem data");

    fireEvent.keyDown(modal, { key: "Escape" });
    expect(
      screen.queryByTestId("completed-diary-modal")
    ).not.toBeInTheDocument();
  });

  test("aba Sessões exibe soma das últimas 2 semanas, histórico completo e abre o drawer pela linha", async () => {
    const oldOnlyAnalytics = {
      ...mockAnalytics,
      todayDate: "2026-12-16",
      recentSessions: [
        {
          id: "old-1",
          shelfEntryId: mockShelfEntries[0]!.id,
          gameTitle: "Clair Obscur: Expedition 33",
          platform: "PC",
          percentageReached: 0,
          minutesPlayed: 180,
          note: "Sessão antiga 1",
          sessionDate: "2026-10-01",
        },
        {
          id: "old-2",
          shelfEntryId: mockShelfEntries[1]!.id,
          gameTitle: "Elden Ring",
          platform: "PS5",
          percentageReached: 0,
          minutesPlayed: 90,
          note: "Sessão antiga 2",
          sessionDate: "2026-09-20",
        },
        {
          id: "old-3",
          shelfEntryId: mockShelfEntries[2]!.id,
          gameTitle: "Hollow Knight",
          platform: "Switch",
          percentageReached: 0,
          minutesPlayed: 60,
          note: "Sessão antiga 3",
          sessionDate: "2026-09-10",
        },
        {
          id: "old-4",
          shelfEntryId: mockShelfEntries[2]!.id,
          gameTitle: "Hollow Knight",
          platform: "Switch",
          percentageReached: 0,
          minutesPlayed: 45,
          note: "Sessão antiga 4",
          sessionDate: "2026-08-01",
        },
      ],
    };

    render(
      <MemoryRouter initialEntries={["/perfil?aba=sessoes"]}>
        <ProfilePage
          player={mockPlayerProfile}
          shelf={mockShelfEntries}
          analytics={oldOnlyAnalytics}
          friends={mockFriends}
          onUpdateProfile={async () => {}}
          onToggleFriend={async () => {}}
          onStartGame={async () => {}}
          onCompleteGame={async () => {}}
          onMoveStatus={async () => {}}
        />
      </MemoryRouter>
    );

    expect(screen.getByTestId("sessions-two-weeks-metric")).toHaveTextContent(
      "0h nas últimas 2 semanas"
    );
    const timeline = screen.getByTestId("sessions-timeline");
    expect(timeline).toHaveTextContent("Sessão antiga 1");
    expect(timeline).toHaveTextContent("Sessão antiga 2");
    expect(timeline).toHaveTextContent("Sessão antiga 3");
    expect(timeline).toHaveTextContent("Sessão antiga 4");

    fireEvent.click(
      within(timeline).getByRole("button", {
        name: /Clair Obscur: Expedition 33/i,
      })
    );
    expect(await screen.findByTestId("campaign-drawer")).toBeInTheDocument();
  });

  test("não exibe Noob nem NÍVEL 1/11 enquanto isShelfLoading for true e progression for null", () => {
    renderProfile("/perfil", async () => {}, {
      shelf: [],
      progression: null,
      isShelfLoading: true,
    });

    expect(screen.getByTestId("profile-level-skeleton")).toBeInTheDocument();
    expect(screen.queryByTestId("profile-level-card")).not.toBeInTheDocument();
    expect(screen.queryByText("Noob")).not.toBeInTheDocument();
    expect(screen.queryByText(/NÍVEL 1\/11/i)).not.toBeInTheDocument();
  });

  test("exibe badge de nível, nível atual e linha de XP no Gamer Card e abre caixa com todos os 11 níveis, badges, requisitos e resumos", async () => {
    const progression: PlayerProgressionSummary = {
      rankTier: 5,
      maxRankTier: 11,
      rankTitle: "Parte do Sofá",
      nextRankTitle: "Platinador",
      totalXp: 7840,
      totalCompletedRuns: 52,
      totalUniqueCompletedGames: 48,
      totalReplays: 4,
      distinctGenres: 5,
      distinctPlatforms: 3,
      totalPlatinums: 2,
      nextRank: {
        requiredRuns: 75,
        requiredGenres: 6,
        requiredPlatforms: 3,
        requiredPlatinums: 3,
      },
    };

    renderProfile("/perfil", async () => {}, {
      progression,
    });

    const levelCard = screen.getByTestId("profile-level-card");
    expect(levelCard.tagName).toBe("DIV");
    expect(levelCard).toHaveTextContent("Nível 5");
    expect(levelCard).toHaveTextContent("Parte do Sofá");
    expect(levelCard).not.toHaveTextContent(/próx/i);
    expect(levelCard.textContent).not.toMatch(/%/);
    expect(screen.getByTestId("profile-level-badge").className).not.toContain(
      "group-hover"
    );
    expect(screen.getByTestId("profile-level-badge")).toHaveAttribute(
      "alt",
      "Badge nível Parte do Sofá"
    );
    expect(screen.getByTestId("profile-xp-bar")).toBeInTheDocument();
    expect(screen.getByTestId("profile-xp-bar-fill")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Ver todos os níveis de patente" })
    );

    const modal = await screen.findByTestId("profile-rank-modal");
    expect(modal).toHaveTextContent("Níveis & Patentes");
    expect(modal).toHaveTextContent("Nível 5");
    expect(modal).toHaveTextContent("atual");

    for (const rank of RANK_CATALOG) {
      const row = screen.getByTestId(`rank-tier-row-${rank.tier}`);
      expect(row.textContent).toContain(rank.title);
      expect(row.textContent).toContain(rank.summary);
      expect(
        within(row).getByAltText(`Badge ${rank.title}`)
      ).toBeInTheDocument();
    }

    const noobRow = screen.getByTestId("rank-tier-row-1");
    expect(noobRow.textContent).toContain("Zerados0–4");
    expect(noobRow.textContent).toContain("Gêneros—");
    expect(noobRow.textContent).toContain("Plataformas—");
    expect(noobRow.textContent).toContain("Platinas—");

    const fearowRow = screen.getByTestId("rank-tier-row-11");
    expect(fearowRow.textContent).toContain("Zerados300");
    expect(fearowRow.textContent).toContain("Gêneros12");
    expect(fearowRow.textContent).toContain("Plataformas6");
    expect(fearowRow.textContent).toContain("Platinas30");

    fireEvent.click(screen.getByLabelText("Fechar janela de níveis"));
    await waitFor(() => {
      expect(screen.queryByTestId("profile-rank-modal")).not.toBeInTheDocument();
    });
  }, 15000);

  test("exibe arquétipo principal, até 1 secundário com Reason e estado Em calibração no card", () => {
    const playerWithArchetypes: PlayerProfileDto = {
      ...mockPlayerProfile,
      archetypes: {
        primary: {
          code: "sadico",
          label: "Sádico",
          rarity: "epico",
          rarityLabel: "Épico",
          score: 15,
          reason: "3 de 10 zeradas (30%) foram em Soulslikes.",
          exampleGames: [
            {
              gameId: "game-bb",
              title: "Bloodborne",
              coverUrl: null,
              status: "finalizados",
              genres: ["Ação", "Terror"],
            },
            {
              gameId: "game-ds3",
              title: "Dark Souls III",
              coverUrl: null,
              status: "jogando-agora",
              genres: ["RPG"],
            },
          ],
        },
        secondary: [
          {
            code: "nostalgico",
            label: "Nostálgico",
            rarity: "raro",
            rarityLabel: "Raro",
            score: 10,
            reason: "3 de 10 zeradas (30%) são replays de campanhas.",
          },
          {
            code: "retro",
            label: "Retrô",
            rarity: "incomum",
            rarityLabel: "Incomum",
            score: 5,
            reason: "6 de 10 zeradas (60%) foram em plataformas clássicas.",
          },
        ],
        isCalibrating: false,
        completedRunsCount: 10,
        minimumCompletedRunsRequired: 8,
      },
    };

    const { rerender } = render(
      <MemoryRouter initialEntries={["/perfil"]}>
        <ProfilePage
          player={playerWithArchetypes}
          shelf={mockShelfEntries}
          analytics={mockAnalytics}
          friends={mockFriends}
          onUpdateProfile={async () => {}}
          onToggleFriend={async () => {}}
          onStartGame={async () => {}}
          onCompleteGame={async () => {}}
          onMoveStatus={async () => {}}
        />
      </MemoryRouter>
    );

    const archetypesBlock = screen.getByTestId("bento-archetypes");
    expect(within(archetypesBlock).getByTestId("bento-archetype-primary")).toHaveTextContent("Sádico");
    expect(within(archetypesBlock).getByTestId("bento-archetype-primary")).toHaveTextContent("Épico");
    expect(within(archetypesBlock).getByTestId("bento-archetype-primary")).not.toHaveTextContent("Principal");
    expect(within(archetypesBlock).getByTestId("bento-archetype-primary")).toHaveTextContent(
      "3 de 10 zeradas (30%) foram em Soulslikes."
    );
    const examplesBlock = within(archetypesBlock).getByTestId(
      "bento-archetype-examples"
    );
    expect(within(examplesBlock).getByTitle("Bloodborne")).toBeInTheDocument();
    expect(within(examplesBlock).getByTitle("Dark Souls III")).toBeInTheDocument();
    expect(examplesBlock).not.toHaveTextContent("Zerado");

    const secondaryChips = within(archetypesBlock).getAllByTestId("profile-archetype-secondary");
    expect(secondaryChips).toHaveLength(1);
    expect(secondaryChips[0]).toHaveTextContent("Nostálgico");
    expect(secondaryChips[0]).toHaveTextContent("Raro");
    expect(secondaryChips[0]).toHaveTextContent(
      "3 de 10 zeradas (30%) são replays de campanhas."
    );
    expect(within(archetypesBlock).queryByText("Retrô")).not.toBeInTheDocument();

    const calibratingPlayer: PlayerProfileDto = {
      ...mockPlayerProfile,
      archetypes: {
        primary: null,
        secondary: [],
        isCalibrating: true,
        completedRunsCount: 3,
        minimumCompletedRunsRequired: 8,
      },
    };

    rerender(
      <MemoryRouter initialEntries={["/perfil"]}>
        <ProfilePage
          player={calibratingPlayer}
          shelf={mockShelfEntries}
          analytics={mockAnalytics}
          friends={mockFriends}
          onUpdateProfile={async () => {}}
          onToggleFriend={async () => {}}
          onStartGame={async () => {}}
          onCompleteGame={async () => {}}
          onMoveStatus={async () => {}}
        />
      </MemoryRouter>
    );

    expect(screen.getByTestId("bento-archetypes-empty")).toHaveTextContent(
      "Escolha um jogo ou franquia favorita para ver um arquétipo inicial, ou zere 8 campanhas para o definitivo."
    );
  });

  test("exibe Jogando Agora apenas para atividade nas últimas 2 semanas, e mostra Membro Desde + Última Sessão", () => {
    const baseEntry = mockShelfEntries[0]!;
    const recentPlayingEntry: ShelfEntryDto = {
      ...baseEntry,
      id: "playing-recent",
      gameId: "game-playing-recent",
      title: "Resident Evil 4",
      status: "jogando-agora",
      sessionCount: 4,
      lastSessionDate: "2026-11-26",
      updatedAt: "2026-11-26T18:00:00Z",
    };
    const oldPlayingEntry: ShelfEntryDto = {
      ...baseEntry,
      id: "playing-old",
      gameId: "game-playing-old",
      title: "Jogo Antigo",
      status: "jogando-agora",
      sessionCount: 2,
      lastSessionDate: "2026-11-01",
      updatedAt: "2026-11-01T18:00:00Z",
    };
    const wantEntry: ShelfEntryDto = {
      ...baseEntry,
      id: "want-1",
      gameId: "game-want-1",
      title: "Jogo Quero Jogar",
      status: "quero-jogar",
      sessionCount: 0,
      lastSessionDate: null,
    };
    const completedEntry: ShelfEntryDto = {
      ...baseEntry,
      id: "done-1",
      gameId: "game-done-1",
      title: "Jogo Zerado",
      status: "finalizados",
      sessionCount: 5,
      lastSessionDate: "2026-03-15",
    };
    const pausedEntry: ShelfEntryDto = {
      ...baseEntry,
      id: "paused-1",
      gameId: "game-paused-1",
      title: "Jogo Pausado",
      status: "pausados",
      sessionCount: 1,
      lastSessionDate: "2026-03-10",
    };

    const playerWithCreatedAt: PlayerProfileDto = {
      ...mockPlayerProfile,
      createdAtUtc: "2021-10-15T12:00:00Z",
      totalGamesCount: 5,
      lastSessionAtUtc: "2026-03-20T18:00:00Z",
    };

    const { rerender } = renderProfile("/perfil", async () => {}, {
      player: playerWithCreatedAt,
      shelf: [
        recentPlayingEntry,
        oldPlayingEntry,
        wantEntry,
        completedEntry,
        pausedEntry,
      ],
    });

    const playingCard = screen.getByTestId("profile-playing-now-card");
    expect(playingCard).toHaveTextContent("Jogando Agora");
    expect(playingCard).toHaveTextContent("Resident Evil 4");
    expect(playingCard).toHaveTextContent("Sessão #4");

    const footerMeta = screen.getByTestId("profile-footer-meta");
    expect(footerMeta).toHaveTextContent("Membro desde out 2021");
    expect(footerMeta).not.toHaveTextContent("cadastrados");
    expect(footerMeta).toHaveTextContent("Última sessão");

    rerender(
      <MemoryRouter initialEntries={["/perfil"]}>
        <ProfilePage
          player={playerWithCreatedAt}
          shelf={[oldPlayingEntry, wantEntry, completedEntry, pausedEntry]}
          analytics={mockAnalytics}
          friends={mockFriends}
          onUpdateProfile={async () => {}}
          onToggleFriend={async () => {}}
          onStartGame={async () => {}}
          onCompleteGame={async () => {}}
          onMoveStatus={async () => {}}
        />
      </MemoryRouter>
    );

    expect(
      screen.queryByTestId("profile-playing-now-card")
    ).not.toBeInTheDocument();
  });

  test("permite navegar para o perfil dos amigos na aba Amigos e em Descobrir", () => {
    renderProfile("/perfil?aba=amigos");

    expect(screen.getByRole("link", { name: /Lucas Andrade/i })).toHaveAttribute("href", "/perfil/lucas");
    expect(screen.getByRole("link", { name: /Beatriz Costa/i })).toHaveAttribute("href", "/perfil/bia");
  });

  test("desfazer amizade exige confirmação", async () => {
    let removed = 0;
    render(
      <FriendActions
        status="Accepted"
        name="Lucas Andrade"
        onAdd={() => {}}
        onRemove={() => {
          removed += 1;
        }}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Remover amizade" }));
    expect(removed).toBe(0);

    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar remoção de Lucas Andrade" })
    );
    await waitFor(() => expect(removed).toBe(1));
  });
});
