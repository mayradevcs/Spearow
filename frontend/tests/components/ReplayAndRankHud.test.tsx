import { useEffect } from "react";
import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { AuthProvider, useAuth } from "../../src/app/AuthContext";
import { QueryProvider } from "../../src/app/QueryProvider";
import { GameDossierModal } from "../../src/features/catalog/components/GameDossierModal";
import { CampaignDrawer } from "../../src/features/sessions/components/CampaignDrawer";
import { ShelfPage } from "../../src/features/shelf/ShelfPage";
import { filterAndSortShelfEntries } from "../../src/features/shelf/lib/shelfFilterEngine";
import { DEFAULT_SHELF_FILTERS } from "../../src/features/shelf/lib/shelfFilterTypes";
import type { FetchLike } from "../../src/shared/api/apiClient";
import type {
  CatalogGameDto,
  PlayerProgressionSummary,
  ShelfEntryDto,
} from "../../src/shared/api/types";
import { mockCatalogGames, mockPlayerProfile, mockShelfEntries } from "../fixtures/mockData";

function AuthSessionHydrator() {
  const { setSession } = useAuth();
  useEffect(() => {
    setSession("fake-jwt-token", {
      id: mockPlayerProfile.id,
      displayName: mockPlayerProfile.displayName,
      username: mockPlayerProfile.username,
      avatarColor: mockPlayerProfile.avatarColor,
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

describe("Replay multi-plataforma, Histórico de Runs e HUD de Patente", () => {
  test("GameDossierModal exibe banner JÁ NA ESTANTE, bloqueia edição manual/replay e direciona para a estante com o jogo", () => {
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
    );

    expect(
      screen.getByText(/JÁ NA ESTANTE \/\/ REGISTRADO EM: PS2/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Registrar Replay" })
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Plataforma")).not.toBeInTheDocument();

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

  test("ShelfPage exibe HUD de Patente Anti-Farm, tag RUN #2 e filtra por plataforma histórica das runs", () => {
    const progression: PlayerProgressionSummary = {
      rankTier: 7,
      maxRankTier: 11,
      rankTitle: "Anti-Backlog",
      nextRankTitle: "Mestre da Estante",
      totalXp: 14280,
      totalCompletedRuns: 18,
      totalUniqueCompletedGames: 15,
      totalReplays: 3,
      distinctGenres: 6,
      distinctPlatforms: 4,
      totalPlatinums: 2,
      nextRank: {
        requiredRuns: 20,
        requiredGenres: 5,
        requiredPlatforms: 4,
        requiredPlatinums: 3,
      },
    };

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
                    progression={progression}
                  />
                }
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryProvider>
    );

    const hud = screen.getByTestId("rank-progression-hud");
    expect(hud).toHaveTextContent("PATENTE [7/11] // ANTI-BACKLOG");
    expect(hud).toHaveTextContent("14.280 XP");
    expect(hud).toHaveTextContent("Próxima: Mestre da Estante");
    expect(hud).toHaveTextContent("Falta 1× 100% · 2 zeradas");
    expect(
      within(hud).getByRole("link", { name: /Ver detalhes no Perfil/i })
    ).toHaveAttribute("href", "/perfil");

    expect(screen.getByText("RUN #2")).toBeInTheDocument();

    // Filtro por PS2 deve continuar encontrando o jogo mesmo após replay no PC
    const filteredByPs2 = filterAndSortShelfEntries([multiRunEntry], {
      ...DEFAULT_SHELF_FILTERS,
      platform: "ps2",
    });
    expect(filteredByPs2).toHaveLength(1);
    expect(filteredByPs2[0]!.id).toBe("ug-re4");
  });

  test("RankProgressionHud exibe EVOLUÇÃO MÁXIMA ALCANÇADA no Tier 11 (nextRank == null)", () => {
    const maxProgression: PlayerProgressionSummary = {
      rankTier: 11,
      maxRankTier: 11,
      rankTitle: "Fearow",
      nextRankTitle: null,
      totalXp: 50000,
      totalCompletedRuns: 80,
      totalUniqueCompletedGames: 65,
      totalReplays: 15,
      distinctGenres: 12,
      distinctPlatforms: 8,
      totalPlatinums: 20,
      nextRank: null,
    };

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
                    progression={maxProgression}
                  />
                }
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryProvider>
    );

    expect(
      screen.getByText(/EVOLUÇÃO MÁXIMA ALCANÇADA \/\/ FEAROW/i)
    ).toBeInTheDocument();
  });

  test("CampaignDrawer exibe HISTÓRICO DE CAMPANHAS // SAVE CYCLES, permite editar run individual e adicionar replay bloqueando plataforma existente", async () => {
    const updatedRunsCalls: Array<Record<string, unknown>> = [];
    const replayCalls: Array<Record<string, unknown>> = [];

    render(
      <CampaignDrawer
        entry={multiRunEntry}
        open
        onOpenChange={() => {}}
        onChangeStatus={async () => {}}
        onUpdateRun={async (userGameId, runId, payload) => {
          updatedRunsCalls.push({ userGameId, runId, ...payload });
        }}
        onRegisterReplay={async (userGameId, payload) => {
          replayCalls.push({ userGameId, ...payload });
        }}
      />
    );

    expect(
      screen.queryByRole("button", { name: "Alterar estado de jogo" })
    ).not.toBeInTheDocument();

    expect(
      screen.getByText(/HISTÓRICO DE CAMPANHAS \/\/ SAVE CYCLES/i)
    ).toBeInTheDocument();

    const run1 = screen.getByTestId("campaign-run-run-1");
    expect(run1).toHaveTextContent("RUN #1");
    expect(run1).toHaveTextContent("PS2");
    expect(run1).toHaveTextContent("2011");
    expect(run1).toHaveTextContent("História");

    const run2 = screen.getByTestId("campaign-run-run-2");
    expect(run2).toHaveTextContent("RUN #2");
    expect(run2).toHaveTextContent("PC");
    expect(run2).toHaveTextContent("2021");
    expect(run2).toHaveTextContent("100%");
    expect(run2).toHaveTextContent("[REPLAY]");

    // Editar RUN #1
    fireEvent.click(screen.getByRole("button", { name: "Editar run 1" }));
    expect(screen.getByRole("button", { name: "História" })).toHaveTextContent(
      "~16h"
    );
    expect(screen.getByRole("button", { name: "Explorador" })).toHaveTextContent(
      "~22h"
    );
    expect(screen.getByRole("button", { name: "100%" })).toHaveTextContent(
      "~30h"
    );
    fireEvent.change(screen.getByLabelText("Ano que zerou na run"), {
      target: { value: "2012" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Explorador" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => {
      expect(updatedRunsCalls).toHaveLength(1);
    });
    expect(updatedRunsCalls[0]).toMatchObject({
      userGameId: "ug-re4",
      runId: "run-1",
      status: "finalizados",
      completedYear: 2012,
      completionTier: "Explorer",
    });

    // Abrir formulário de replay no drawer
    fireEvent.click(
      screen.getByRole("button", { name: /Rejogar em outra plataforma/i })
    );
    expect(
      screen.getByRole("button", { name: /PS2.*Já registrado/i })
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /PC.*Já registrado/i })
    ).toBeDisabled();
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
      userGameId: "ug-re4",
      platform: "Switch",
      status: "jogando-agora",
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
      logs: [],
      sessionCount: 0,
      totalMinutes: 0,
    };

    render(
      <CampaignDrawer
        entry={wantToPlayEntry}
        open
        onOpenChange={() => {}}
        onChangeStatus={async () => {}}
        onUpdateRun={async () => {}}
      />
    );

    expect(
      screen.queryByText(/HISTÓRICO DE CAMPANHAS \/\/ SAVE CYCLES/i)
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/RUN #1/i)).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Alterar estado de jogo" })
    ).toBeInTheDocument();
  });

  test("CampaignDrawer permite editar plataforma, limpar ano, alterar tier com feedback e trata erro 409", async () => {
    const updatedCalls: Array<Record<string, unknown>> = [];
    let shouldConflict = false;

    render(
      <CampaignDrawer
        entry={multiRunEntry}
        open
        onOpenChange={() => {}}
        onUpdateRun={async (userGameId, runId, payload) => {
          if (shouldConflict) {
            throw new Error(
              "Você já possui uma run cadastrada nesta plataforma para este jogo."
            );
          }
          updatedCalls.push({ userGameId, runId, ...payload });
        }}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Editar run 1" }));

    const platformSelect = screen.getByLabelText("Plataforma da run");
    const pcOption = within(platformSelect).getByRole("option", {
      name: /PC \(Já ocupada\)/i,
    }) as HTMLOptionElement;
    expect(pcOption.disabled).toBe(true);

    fireEvent.change(platformSelect, { target: { value: "Switch" } });
    fireEvent.click(screen.getByRole("button", { name: "Limpar ano" }));
    expect(
      (screen.getByLabelText("Ano que zerou na run") as HTMLInputElement).value
    ).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "100%" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => {
      expect(updatedCalls).toHaveLength(1);
    });
    expect(updatedCalls[0]).toMatchObject({
      userGameId: "ug-re4",
      runId: "run-1",
      platform: "Switch",
      status: "finalizados",
      completedYear: null,
      completionTier: "Platinum",
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      /Run atualizada com sucesso/i
    );

    // Simular erro 409 vindo do backend
    shouldConflict = true;
    fireEvent.click(screen.getByRole("button", { name: "Editar run 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Você já possui uma run cadastrada nesta plataforma para este jogo/i
    );
  });

  test("ShelfPage + CampaignDrawer exclui run entre múltiplas mantendo o jogo e atualizando HUD, e exclui única run removendo o jogo", async () => {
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

    const hud = await screen.findByTestId("rank-progression-hud");
    expect(hud).toHaveTextContent("450 XP");

    // 1. Abrir detalhes de Resident Evil 4 (2 runs) e excluir run-2
    fireEvent.click(
      screen.getByRole("button", { name: "Ver save slots de Resident Evil 4" })
    );
    const drawer1 = await screen.findByTestId("campaign-drawer");
    expect(
      within(drawer1).queryByRole("button", { name: "Excluir run 2" })
    ).not.toBeInTheDocument();
    fireEvent.click(within(drawer1).getByRole("button", { name: "Editar run 2" }));
    fireEvent.click(within(drawer1).getByRole("button", { name: "Excluir run 2" }));
    expect(
      within(drawer1).getByText(
        "Excluir esta run removerá também os checkpoints/notas vinculados a ela e recalculará seu XP."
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
    expect(screen.getByTestId("rank-progression-hud")).toHaveTextContent("290 XP");
    expect(
      screen.getByTestId("shelf-completed-card-ug-re4")
    ).toBeInTheDocument();

    fireEvent.click(
      within(drawer1).getByRole("button", { name: "Fechar gaveta de save slots" })
    );

    // 2. Abrir detalhes de Hollow Knight (1 run) e excluir run-single
    fireEvent.click(
      screen.getByRole("button", { name: "Ver save slots de Hollow Knight" })
    );
    const drawer2 = await screen.findByTestId("campaign-drawer");
    expect(
      within(drawer2).queryByRole("button", { name: "Excluir run 1" })
    ).not.toBeInTheDocument();
    fireEvent.click(within(drawer2).getByRole("button", { name: "Editar run 1" }));
    fireEvent.click(within(drawer2).getByRole("button", { name: "Excluir run 1" }));
    expect(
      within(drawer2).getByText(
        "Esta é a única run deste jogo. Excluir também removerá o jogo da sua estante e recalculará seu XP."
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
    expect(screen.getByTestId("rank-progression-hud")).toHaveTextContent("140 XP");
  });

  test("CampaignDrawer não permite abrir nova run/replay quando o jogo está apenas em Quero Jogar", () => {
    const backlogEntry: ShelfEntryDto = {
      ...mockShelfEntries[0]!,
      id: "ug-backlog",
      gameId: "game-backlog",
      title: "The Legend of Zelda: Breath of the Wild",
      status: "quero-jogar",
      platform: "Switch",
      runs: [
        {
          id: "run-backlog",
          platform: "Switch",
          status: "quero-jogar",
          completionTier: "None",
          completedYear: null,
          isReplay: false,
        },
      ],
    };

    render(
      <CampaignDrawer
        entry={backlogEntry}
        open
        onOpenChange={() => {}}
        onOpenLogSession={() => {}}
        onChangeStatus={async () => {}}
        onUpdateRun={async () => {}}
        onRegisterReplay={async () => {}}
      />
    );

    expect(
      screen.queryByRole("button", { name: /Rejogar em outra plataforma/i })
    ).not.toBeInTheDocument();
  });
});
