import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { AuthProvider } from "../../src/app/AuthContext";
import { QueryProvider } from "../../src/app/QueryProvider";
import { GameDossierModal } from "../../src/features/catalog/components/GameDossierModal";
import { CampaignDrawer } from "../../src/features/sessions/components/CampaignDrawer";
import { ShelfPage } from "../../src/features/shelf/ShelfPage";
import { filterAndSortShelfEntries, DEFAULT_SHELF_FILTERS } from "../../src/features/shelf/lib/shelfFilters";
import type {
  CatalogGameDto,
  PlayerProgressionSummary,
  ShelfEntryDto,
} from "../../src/shared/api/types";
import { mockCatalogGames, mockShelfEntries } from "../fixtures/mockData";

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
  test("GameDossierModal exibe banner JÁ NA ESTANTE, bloqueia plataforma registrada (case-insensitive) e envia Registrar Replay com Ano e Estilo", async () => {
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

    const replayCalls: Array<Record<string, unknown>> = [];

    render(
      <MemoryRouter>
        <GameDossierModal
          game={igdbWithRegistered}
          onClose={() => {}}
          onAddToShelf={async () => {}}
          onRegisterReplay={async (payload) => {
            replayCalls.push(payload as unknown as Record<string, unknown>);
          }}
        />
      </MemoryRouter>
    );

    expect(
      screen.getByText(/JÁ NA ESTANTE \/\/ REGISTRADO EM: PS2/i)
    ).toBeInTheDocument();

    const submitBtn = screen.getByRole("button", { name: "Registrar Replay" });
    expect(submitBtn).toBeInTheDocument();

    // Quick button PS2 deve estar desabilitado com badge Já registrado
    const ps2Button = screen.getByRole("button", { name: /PS2.*Já registrado/i });
    expect(ps2Button).toBeDisabled();

    // Digitar "ps2" (case-insensitive) no input customizado deve bloquear envio e mostrar validação
    const platformInput = screen.getByLabelText("Plataforma");
    fireEvent.change(platformInput, { target: { value: "ps2" } });

    expect(
      screen.getByText(/Esta plataforma já foi registrada para este jogo/i)
    ).toBeInTheDocument();
    expect(submitBtn).toBeDisabled();

    // Selecionar PC, status Zerado, ano 2024 e estilo 100%
    fireEvent.change(platformInput, { target: { value: "PC" } });
    expect(submitBtn).not.toBeDisabled();

    fireEvent.change(screen.getByLabelText("Status inicial"), {
      target: { value: "finalizados" },
    });

    fireEvent.change(screen.getByLabelText("Ano em que zerou"), {
      target: { value: "2024" },
    });

    fireEvent.click(screen.getByRole("radio", { name: "100%" }));
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(replayCalls).toHaveLength(1);
    });
    expect(replayCalls[0]).toMatchObject({
      userGameId: "ug-re4",
      platform: "PC",
      status: "finalizados",
      completionTier: "Platinum",
      completedYear: 2024,
    });
  });

  test("ShelfPage exibe HUD de Patente Anti-Farm, tag ↻ REPLAY (2x) e filtra por plataforma histórica das runs", () => {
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
    expect(hud).toHaveTextContent("• 3 replays");
    expect(hud).toHaveTextContent("Zeradas 18/20");
    expect(hud).toHaveTextContent("Gêneros 6/5");
    expect(hud).toHaveTextContent("Plataformas 4/4");
    expect(hud).toHaveTextContent("100% 2/3");

    expect(screen.getByText("↻ REPLAY (2x)")).toBeInTheDocument();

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
});
