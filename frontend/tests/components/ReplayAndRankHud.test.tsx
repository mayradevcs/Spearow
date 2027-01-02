import { useEffect } from "react";
import { describe, expect, test } from "bun:test";
import { fireEvent, render as renderBare, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { AuthProvider, useAuth } from "../../src/app/AuthContext";
import { QueryProvider } from "../../src/app/QueryProvider";
import { GameDossierModal } from "../../src/features/catalog/components/GameDossierModal";
import { CampaignDrawer } from "../../src/features/sessions/components/CampaignDrawer";
import { ShelfPage } from "../../src/features/shelf/ShelfPage";
import { filterAndSortShelfEntries } from "../../src/features/shelf/lib/shelfFilterEngine";
import { DEFAULT_SHELF_FILTERS } from "../../src/features/shelf/lib/shelfFilterTypes";
import type { FetchLike } from "../../src/shared/api/apiClient";
import { COMPLETION_TIER_TO_BACKEND, STATUS_TO_BACKEND } from "../../src/shared/lib/campaignRuns";
import type {
  CatalogGameDto,
  PlayerProgressionSummary,
  ShelfEntryDto,
} from "../../src/shared/api/types";
import { mockCatalogGames, mockPlayerProfile, mockShelfEntries } from "../fixtures/mockData";

const render = (ui: React.ReactElement) => renderBare(ui, { wrapper: QueryProvider });

function AuthSessionHydrator() {
  const { setSession } = useAuth();
  useEffect(() => {
    setSession("fake-jwt-token", {
      id: mockPlayerProfile.id,
      displayName: mockPlayerProfile.displayName,
      username: mockPlayerProfile.username,
    });
  }, [setSession]);
  return null;
}

const multiRunEntry: ShelfEntryDto = {
  ...mockShelfEntries[0]!,
  id: "ug-re4",
  userGameId: "ug-re4",
  gameId: "game-re4",
  title: "Resident Evil 4",
  releaseYear: 2005,
  platforms: ["PS2", "PC", "Switch"],
  officialPlatforms: ["PS2", "PC", "Switch"],
  platform: "PC",
  playedPlatform: "PC",
  status: "jogando-agora",
  replayCount: 1,
  registeredPlatforms: ["PS2", "PC"],
  mainStoryMinutes: 960,
  explorerMinutes: 1320,
  completionistMinutes: 1800,
  runs: [
    {
      id: "run-1",
      platform: "PS2",
      status: "finalizados",
      completionTier: "MainStory",
      completedYear: 2011,
      isReplay: false,
    },
    {
      id: "run-2",
      platform: "PC",
      status: "finalizados",
      completionTier: "Platinum",
      completedYear: 2021,
      isReplay: true,
    },
  ],
};

const escolher = (campo: string, opcao: string | RegExp) => {
  fireEvent.click(screen.getByRole("button", { name: campo }));
  fireEvent.click(within(screen.getByRole("listbox", { name: campo })).getByRole("option", { name: opcao }));
};

const renderDrawer = (
  entry: ShelfEntryDto,
  onRunRequest: (url: string, init: RequestInit) => Response = () => new Response("{}", { status: 404 })
) => {
  const fetchImpl: FetchLike = async (input, init) => {
    const url = input.toString();
    if (init?.method && init.method !== "GET") return onRunRequest(url, init);
    return Response.json({ sessions: [], lastCheckpointNote: null });
  };

  render(
    <AuthProvider disableAutoRefresh fetchImpl={fetchImpl}>
      <AuthSessionHydrator />
      <CampaignDrawer entry={entry} open onOpenChange={() => {}} />
    </AuthProvider>
  );
};

const runMutationResponse = () =>
  Response.json({
    userGameId: "ug-re4",
    gameId: "game-re4",
    platform: "PC",
    status: "jogando-agora",
    replayCount: 1,
    run: multiRunEntry.runs[0],
    runs: multiRunEntry.runs,
    registeredPlatforms: ["PS2", "PC"],
  });

describe("Replay multi-plataforma e histórico de campanhas", () => {
  test("GameDossierModal avisa que já está na estante, bloqueia edição manual/replay e direciona para a estante com o jogo", () => {
    const igdbWithRegistered: CatalogGameDto = {
      ...mockCatalogGames[0]!,
      id: "400",
      igdbId: 400,
      title: "Resident Evil 4",
      releaseYear: 2005,
      officialPlatforms: ["PS2", "PC", "PS4"],
      availableShelfPlatforms: ["PS2", "PC", "PS4", "Emulador"],
      registeredPlatforms: ["PS2"],
      existingUserGameId: "ug-re4",
    };

    render(
      <QueryProvider>
      <AuthProvider disableAutoRefresh>
      <MemoryRouter>
        <GameDossierModal
          game={igdbWithRegistered}
          shelfEntry={{
            ...mockShelfEntries[0]!,
            id: "ug-re4",
            gameId: "400",
            status: "jogando-agora",
            platform: "PS2",
            registeredPlatforms: ["PS2"],
          }}
          onClose={() => {}}
          onAddToShelf={async () => {}}
        />
      </MemoryRouter>
      </AuthProvider>
      </QueryProvider>
    );

    expect(screen.getByText("já está na sua estante")).toBeInTheDocument();
    expect(screen.getByText("no PS2")).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();

    const goToShelfLink = screen.getByRole("link", {
      name: /Ir para estante/i,
    });
    expect(goToShelfLink).toHaveAttribute(
      "href",
      "/estante/jogando-agora?game=400"
    );
  });

  test("ShelfPage exibe em Zerados jogo que está em Jogando Agora mas já possui uma run zerada", () => {
    const replayingCompletedGame: ShelfEntryDto = {
      ...mockShelfEntries[0]!,
      id: "ug-gta-sa",
      gameId: "game-gta-sa",
      title: "Grand Theft Auto: San Andreas",
      status: "jogando-agora",
      platform: "PC",
      replayCount: 1,
      runs: [
        {
          id: "run-1",
          platform: "PS2",
          status: "finalizados",
          completionTier: "MainStory",
          completedYear: 2012,
          isReplay: false,
        },
        {
          id: "run-2",
          platform: "PC",
          status: "jogando-agora",
          completionTier: "None",
          completedYear: null,
          isReplay: true,
        },
      ],
    };

    render(
      <QueryProvider>
        <MemoryRouter initialEntries={["/estante/zerados"]}>
          <AuthProvider disableAutoRefresh>
            <Routes>
              <Route
                path="/estante/:statusSlug"
                element={<ShelfPage shelf={[replayingCompletedGame]} />}
              />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      </QueryProvider>
    );

    expect(screen.getByText("Grand Theft Auto: San Andreas")).toBeInTheDocument();
  });

  test("ShelfPage marca Replay e filtra por plataforma histórica das runs", () => {
    const noopFetch = async () => new Response("{}", { status: 401 });

    render(
      <QueryProvider>
        <AuthProvider disableAutoRefresh fetchImpl={noopFetch}>
          <MemoryRouter initialEntries={["/estante/jogando-agora"]}>
            <Routes>
              <Route
                path="/estante/:statusSlug"
                element={
                  <ShelfPage
                    shelf={[multiRunEntry]}
                  />
                }
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryProvider>
    );

    expect(screen.getByText("Replay")).toBeInTheDocument();

    const filteredByPs2 = filterAndSortShelfEntries([multiRunEntry], {
      ...DEFAULT_SHELF_FILTERS,
      platform: "ps2",
    });
    expect(filteredByPs2).toHaveLength(1);
    expect(filteredByPs2[0]!.id).toBe("ug-re4");
  });


  test("CampaignDrawer exibe CAMPANHAS & REPLAYS, permite editar run individual e adicionar replay em qualquer plataforma", async () => {
    const updatedRunsCalls: Array<Record<string, unknown>> = [];
    const replayCalls: Array<Record<string, unknown>> = [];

    renderDrawer(multiRunEntry, (url, init) => {
      const body = JSON.parse(String(init.body));
      (url.endsWith("/replays") ? replayCalls : updatedRunsCalls).push({ url, ...body });
      return runMutationResponse();
    });

    expect(
      screen.queryByRole("button", { name: "Alterar estado de jogo" })
    ).not.toBeInTheDocument();

    expect(
      screen.getByText(/CAMPANHAS & REPLAYS/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "+ 1 run anterior" }));

    const run1 = screen.getByTestId("campaign-run-run-1");
    expect(run1).toHaveTextContent("Run #1");
    expect(run1).toHaveTextContent("PS2");
    expect(run1).toHaveTextContent("2011");
    expect(run1).toHaveTextContent("História");

    const run2 = screen.getByTestId("campaign-run-run-2");
    expect(run2).toHaveTextContent("Run #2");
    expect(run2).toHaveTextContent("PC");
    expect(run2).toHaveTextContent("2021");
    expect(run2).toHaveTextContent("100%");
    expect(within(run2).getByLabelText("Replay")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Editar run 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Como você zerou" }));
    const tiers = screen.getByRole("listbox", { name: "Como você zerou" });
    for (const hint of ["16h", "22h", "30h"]) {
      expect(tiers).toHaveTextContent(hint);
    }
    fireEvent.click(within(tiers).getByRole("option", { name: /História \+ Extras/ }));
    escolher("Ano que zerou na run", "2012");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => {
      expect(updatedRunsCalls).toHaveLength(1);
    });
    expect(updatedRunsCalls[0]).toMatchObject({
      url: expect.stringContaining("/api/runs/run-1"),
      status: STATUS_TO_BACKEND.finalizados,
      completedYear: 2012,
      completionTier: COMPLETION_TIER_TO_BACKEND.Explorer,
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Rejogar/i })
    );
    expect(
      screen.queryByRole("button", { name: "Xbox 360" })
    ).not.toBeInTheDocument();

    const replaySelect = screen.getByLabelText("Plataforma do replay");
    fireEvent.change(replaySelect, { target: { value: "Switch" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar Replay" }));

    await waitFor(() => {
      expect(replayCalls).toHaveLength(1);
    });
    expect(replayCalls[0]).toMatchObject({
      url: expect.stringContaining("/api/shelf/ug-re4/replays"),
      platform: "Switch",
      status: STATUS_TO_BACKEND["jogando-agora"],
    });
  });

  test("CampaignDrawer não exibe Quero Jogar como RUN #1 e mantém botão Alterar estado de jogo visível", () => {
    const wantToPlayEntry: ShelfEntryDto = {
      ...multiRunEntry,
      id: "ug-wtp",
      userGameId: "ug-wtp",
      status: "quero-jogar",
      platform: "PC",
      playedPlatform: "PC",
      completion: null,
      replayCount: 0,
      runs: [
        {
          id: "run-wtp",
          platform: "PC",
          status: "quero-jogar",
          completionTier: "None",
          completedYear: null,
          isReplay: false,
          totalMinutes: 0,
          createdAtUtc: "2026-01-01T10:00:00Z",
        },
      ],
      sessionCount: 0,
      totalMinutes: 0,
    };

    renderDrawer(wantToPlayEntry);

    expect(
      screen.queryByText(/CAMPANHAS & REPLAYS/i)
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Run #1/i)).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Alterar estado de jogo" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Rejogar/i })
    ).not.toBeInTheDocument();
  });

  test("CampaignDrawer permite editar plataforma, alterar tier com feedback e trata erro da API", async () => {
    const updatedCalls: Array<Record<string, unknown>> = [];
    let shouldFail = false;

    renderDrawer(multiRunEntry, (url, init) => {
      if (shouldFail) {
        return Response.json({ message: "Não foi possível salvar a run." }, { status: 400 });
      }
      updatedCalls.push({ url, ...JSON.parse(String(init.body)) });
      return runMutationResponse();
    });

    fireEvent.click(screen.getByRole("button", { name: "+ 1 run anterior" }));
    fireEvent.click(screen.getByRole("button", { name: "Editar run 1" }));

    escolher("Plataforma da run", "Switch");
    escolher("Como você zerou", /100% \/ Platina/);
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => {
      expect(updatedCalls).toHaveLength(1);
    });
    expect(updatedCalls[0]).toMatchObject({
      url: expect.stringContaining("/api/runs/run-1"),
      platform: "Switch",
      status: STATUS_TO_BACKEND.finalizados,
      completedYear: 2011,
      completionTier: COMPLETION_TIER_TO_BACKEND.Platinum,
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      /Run atualizada com sucesso/i
    );

    shouldFail = true;
    fireEvent.click(screen.getByRole("button", { name: "Editar run 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Não foi possível salvar a run/i
    );
  });

  test("ShelfPage + CampaignDrawer exclui run entre múltiplas mantendo o jogo, e exclui única run removendo o jogo", async () => {
    const serverEntries: ShelfEntryDto[] = [
      {
        ...multiRunEntry,
        status: "finalizados",
      },
      {
        ...mockShelfEntries[0]!,
        id: "ug-single",
        userGameId: "ug-single",
        gameId: "game-single",
        title: "Hollow Knight",
        status: "finalizados",
        platform: "PC",
        playedPlatform: "PC",
        replayCount: 0,
        registeredPlatforms: ["PC"],
        runs: [
          {
            id: "run-single",
            platform: "PC",
            status: "finalizados",
            completionTier: "MainStory",
            completedYear: 2023,
            isReplay: false,
          },
        ],
      },
    ];

    let serverShelf = [...serverEntries];
    let serverProgression: PlayerProgressionSummary = {
      rankTier: 2,
      maxRankTier: 11,
      rankTitle: "Casual",
      nextRankTitle: "Tryhard",
      totalXp: 450,
      totalCompletedRuns: 3,
      totalUniqueCompletedGames: 2,
      totalReplays: 1,
      distinctGenres: 2,
      distinctPlatforms: 2,
      totalPlatinums: 1,
      nextRank: {
        requiredRuns: 15,
        requiredGenres: 3,
        requiredPlatforms: 1,
        requiredPlatinums: 0,
      },
    };
    const deletedUrls: string[] = [];

    const mockFetch: FetchLike = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url.endsWith("/api/shelf") && (!init?.method || init.method === "GET")) {
        return new Response(
          JSON.stringify({
            items: serverShelf,
            progression: serverProgression,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.endsWith("/sessions")) {
        return new Response(
          JSON.stringify({
            gameId: "game-re4",
            title: "Resident Evil 4",
            coverUrl: null,
            platform: "PC",
            status: 2,
            lastCheckpointNote: null,
            totalMinutes: 0,
            sessionCount: 0,
            sessions: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.endsWith("/api/runs/run-2") && init?.method === "DELETE") {
        deletedUrls.push(url);
        const remainingRun = multiRunEntry.runs[0]!;
        serverShelf = serverShelf.map((item) =>
          item.gameId === "game-re4"
            ? {
                ...item,
                platform: "PS2",
                playedPlatform: "PS2",
                replayCount: 0,
                registeredPlatforms: ["PS2"],
                runs: [remainingRun],
              }
            : item
        );
        serverProgression = {
          ...serverProgression,
          rankTier: 1,
          rankTitle: "Noob",
          totalXp: 290,
          totalCompletedRuns: 2,
          totalReplays: 0,
          totalPlatinums: 0,
        };
        return new Response(
          JSON.stringify({
            deletedRunId: "run-2",
            userGameId: "ug-re4",
            gameId: "game-re4",
            userGameDeleted: false,
            deletedSessionsCount: 0,
            platform: "PS2",
            status: 2,
            completionTier: 1,
            completedYear: 2011,
            replayCount: 0,
            runs: [remainingRun],
            registeredPlatforms: ["PS2"],
            progression: serverProgression,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.endsWith("/api/runs/run-single") && init?.method === "DELETE") {
        deletedUrls.push(url);
        serverShelf = serverShelf.filter((item) => item.gameId !== "game-single");
        serverProgression = {
          ...serverProgression,
          totalXp: 140,
          totalCompletedRuns: 1,
          totalUniqueCompletedGames: 1,
        };
        return new Response(
          JSON.stringify({
            deletedRunId: "run-single",
            userGameId: "ug-single",
            gameId: "game-single",
            userGameDeleted: true,
            deletedSessionsCount: 0,
            platform: null,
            status: null,
            completionTier: null,
            completedYear: null,
            replayCount: 0,
            runs: [],
            registeredPlatforms: [],
            progression: serverProgression,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response("Not Found", { status: 404 });
    };

    render(
      <QueryProvider>
        <AuthProvider disableAutoRefresh fetchImpl={mockFetch}>
          <AuthSessionHydrator />
          <MemoryRouter initialEntries={["/estante/zerados"]}>
            <Routes>
              <Route path="/estante/:statusSlug" element={<ShelfPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryProvider>
    );

    fireEvent.click(
      (await screen.findAllByRole("button", { name: "Ver save slots de Resident Evil 4" }))[0]!
    );
    const drawer1 = await screen.findByTestId("campaign-drawer");
    expect(
      within(drawer1).queryByRole("button", { name: "Excluir campanha 2" })
    ).not.toBeInTheDocument();
    fireEvent.click(within(drawer1).getByRole("button", { name: "Editar run 2" }));
    fireEvent.click(within(drawer1).getByRole("button", { name: "Excluir campanha 2" }));
    expect(
      within(drawer1).getByText(
        "Excluir esta campanha removerá também os checkpoints/notas e as expansões marcadas nela, e recalculará seu XP."
      )
    ).toBeInTheDocument();
    fireEvent.click(
      within(drawer1).getByRole("button", { name: "Confirmar exclusão" })
    );

    await waitFor(() => {
      expect(deletedUrls).toContain("/api/runs/run-2");
    });
    await waitFor(() => {
      expect(
        within(drawer1).queryByTestId("campaign-run-run-2")
      ).not.toBeInTheDocument();
    });
    expect(screen.getAllByTestId("shelf-card-ug-re4").length).toBeGreaterThan(0);

    fireEvent.click(
      within(drawer1).getByRole("button", { name: "Fechar gaveta de save slots" })
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Ver save slots de Hollow Knight" })
    );
    const drawer2 = await screen.findByTestId("campaign-drawer");
    expect(
      within(drawer2).queryByRole("button", { name: "Excluir campanha 1" })
    ).not.toBeInTheDocument();
    fireEvent.click(within(drawer2).getByRole("button", { name: "Editar run 1" }));
    fireEvent.click(within(drawer2).getByRole("button", { name: "Excluir campanha 1" }));
    expect(
      within(drawer2).getByText(
        "Esta é a única campanha deste jogo. Excluir também removerá o jogo da sua estante, apagará as expansões marcadas e recalculará seu XP."
      )
    ).toBeInTheDocument();
    fireEvent.click(
      within(drawer2).getByRole("button", { name: "Confirmar exclusão" })
    );

    await waitFor(() => {
      expect(deletedUrls).toContain("/api/runs/run-single");
    });
    await waitFor(() => {
      expect(screen.queryByTestId("campaign-drawer")).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.queryByText("Hollow Knight")).not.toBeInTheDocument();
    });
  });

});
