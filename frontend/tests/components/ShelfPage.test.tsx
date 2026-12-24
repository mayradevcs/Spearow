import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { QueryProvider } from "../../src/app/QueryProvider";
import { AuthProvider } from "../../src/app/AuthContext";
import { ShelfPage } from "../../src/features/shelf/ShelfPage";
import { mockShelfEntries } from "../fixtures/mockData";
import type { ShelfEntryDto } from "../../src/shared/api/types";

const richShelfEntries: ShelfEntryDto[] = [
  ...mockShelfEntries,
  {
    id: "0193748a-2000-7000-8000-000000000004",
    gameId: "0193748a-1000-7000-8000-000000000004",
    title: "The Last of Us Part II",
    coverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co5ziw.jpg",
    releaseYear: 2020,
    genres: ["Aventura", "Shooter"],
    platforms: ["PS5", "PS4"],
    themes: ["Ação", "Drama", "Sobrevivência"],
    gameModes: [],
    developer: "Naughty Dog",
    platform: "PS5",
    status: "jogando-agora",
    percentageReached: 0,
    totalMinutes: 480,
    sessionCount: 5,
    lastSessionDate: "2026-11-29",
    lastNote: "Dia 2 em Seattle.",
    lastCheckpointNote: "Dia 2 em Seattle.",
    timeToBeatNormallyMinutes: 1500,
    completion: null,
    logs: [],
    runs: [],
    replayCount: 0,
  },
  {
    id: "0193748a-2000-7000-8000-000000000005",
    gameId: "0193748a-1000-7000-8000-000000000005",
    title: "Chrono Trigger",
    coverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co3p7d.jpg",
    releaseYear: 1995,
    genres: ["RPG", "Aventura"],
    platforms: ["PC", "DS"],
    themes: ["Fantasia", "Ficção Científica"],
    gameModes: [],
    developer: "Square",
    platform: "Emulador",
    status: "jogando-agora",
    percentageReached: 0,
    totalMinutes: 120,
    sessionCount: 2,
    lastSessionDate: "2026-11-20",
    lastNote: "Cheguei em 600 AD.",
    lastCheckpointNote: "Cheguei em 600 AD.",
    timeToBeatNormallyMinutes: 1380,
    completion: null,
    logs: [],
    runs: [],
    replayCount: 0,
  },
];

function renderShelf(
  initialEntry: string,
  entries: ShelfEntryDto[] = mockShelfEntries
) {
  return render(
    <QueryProvider>
      <AuthProvider disableAutoRefresh>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route
              path="/estante/:statusSlug"
              element={<ShelfPage shelf={entries} />}
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryProvider>
  );
}

describe("ShelfPage (/estante/:statusSlug)", () => {
  test("exibe as 4 abas oficiais, Ambient Cover Glow e cards com capa, título e LastCheckpointNote sem botão redundante Zerar", () => {
    const { container } = renderShelf("/estante/jogando-agora");

    expect(screen.getByRole("link", { name: /Jogando Agora/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Pausado/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Quero Jogar/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Zerados/i })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Abandonados/i })).not.toBeInTheDocument();

    const headerGlow = screen.getByTestId("shelf-ambient-glow");
    expect(headerGlow).toHaveClass("blur-3xl");
    expect(headerGlow).toHaveClass("opacity-20");

    expect(screen.getByText("Clair Obscur: Expedition 33")).toBeInTheDocument();
    expect(screen.getByAltText("Clair Obscur: Expedition 33")).toBeInTheDocument();
    expect(
      screen.getByText(/Ato II — combate por turnos incrível\./)
    ).toBeInTheDocument();

    // Não existe mais o botão separado escrito "Zerar"
    expect(screen.queryByRole("button", { name: "Zerar" })).not.toBeInTheDocument();

    // Estritamente proibido exibir notas, estrelas, porcentagens parciais de progresso ou cronômetro ao vivo
    expect(container.textContent).not.toMatch(/\b[1-9]\d?%\b/);
    expect(container.textContent).not.toMatch(/estrelas|avaliação|cronômetro/i);
  });

  test("exibe jogos zerados na aba /estante/zerados com Hall de Zerados e cards de runs sem permitir registrar nova sessão", () => {
    renderShelf("/estante/zerados");

    expect(screen.getByRole("link", { name: /Zerados/i })).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(screen.getByTestId("shelf-completed-summary")).toHaveTextContent(
      "[ HALL DE ZERADOS ]"
    );
    expect(screen.getByText("Hollow Knight")).toBeInTheDocument();
    expect(screen.getByText(/Derrotei a Radiance!/)).toBeInTheDocument();
    const hkCard = screen.getByTestId(
      `shelf-completed-card-${mockShelfEntries[2]!.id}`
    );
    expect(hkCard).toHaveTextContent("1 zerada");
    expect(hkCard).toHaveTextContent("RUN #1");
    expect(hkCard).toHaveTextContent("Switch");
    expect(hkCard).toHaveTextContent("2026");
    expect(
      screen.queryByRole("button", { name: /Registrar sessão/i })
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Visualização em lista" })
    );
    expect(
      screen.queryByRole("button", { name: /Registrar sessão/i })
    ).not.toBeInTheDocument();
  });

  test("suporta query param /estante?status=zerado abrindo diretamente a aba Zerados filtrável", () => {
    render(
      <QueryProvider>
        <AuthProvider disableAutoRefresh>
          <MemoryRouter initialEntries={["/estante?status=zerado"]}>
            <Routes>
              <Route
                path="/estante"
                element={<ShelfPage shelf={mockShelfEntries} />}
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryProvider>
    );

    expect(screen.getByTestId("shelf-completed-summary")).toHaveTextContent(
      "[ HALL DE ZERADOS ]"
    );
    expect(screen.getByText("Hollow Knight")).toBeInTheDocument();
    expect(screen.queryByText("Elden Ring")).not.toBeInTheDocument();
  });

  test("limita exibição a 3 runs no card de zerado, mostra pílula +X mais no cabeçalho e Replay apenas na última run visível", async () => {
    const fiveRunsShelf: ShelfEntryDto[] = [
      {
        ...mockShelfEntries[2]!,
        id: "ug-re4-5runs",
        gameId: "game-re4-5runs",
        title: "Resident Evil 4",
        runs: [
          {
            id: "r1",
            platform: "PS2",
            status: "finalizados",
            completionTier: "MainStory",
            completedYear: 2007,
            isReplay: false,
          },
          {
            id: "r2",
            platform: "PC",
            status: "finalizados",
            completionTier: "Explorer",
            completedYear: 2014,
            isReplay: true,
          },
          {
            id: "r3",
            platform: "PS4",
            status: "finalizados",
            completionTier: "Platinum",
            completedYear: 2018,
            isReplay: true,
          },
          {
            id: "r4",
            platform: "Switch",
            status: "finalizados",
            completionTier: "MainStory",
            completedYear: 2020,
            isReplay: true,
          },
          {
            id: "r5",
            platform: "PS5",
            status: "finalizados",
            completionTier: "Platinum",
            completedYear: 2023,
            isReplay: true,
          },
        ],
      },
    ];

    render(
      <QueryProvider>
        <AuthProvider disableAutoRefresh>
          <MemoryRouter initialEntries={["/estante/zerados"]}>
            <Routes>
              <Route
                path="/estante/:statusSlug"
                element={<ShelfPage shelf={fiveRunsShelf} />}
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryProvider>
    );

    const card = screen.getByTestId("shelf-completed-card-ug-re4-5runs");
    expect(card).toHaveTextContent("5 zeradas");
    expect(card).toHaveTextContent("RUN #1");
    expect(card).toHaveTextContent("RUN #2");
    expect(card).toHaveTextContent("RUN #3");
    expect(card).not.toHaveTextContent("RUN #4");
    expect(card).not.toHaveTextContent("RUN #5");

    expect(
      within(screen.getByTestId("completed-run-item-r2")).queryByText("Replay")
    ).not.toBeInTheDocument();
    expect(
      within(screen.getByTestId("completed-run-item-r3")).getByText("Replay")
    ).toBeInTheDocument();

    const morePill = within(card).getByRole("button", { name: "+2 mais" });
    fireEvent.click(morePill);
    expect(await screen.findByTestId("campaign-drawer")).toBeInTheDocument();
  });

  test("abre modal de conclusão ao escolher Zerado no menu suspenso customizado e envia ano e plataforma", async () => {
    const completedCalls: Array<{
      entryId: string;
      completionYear: number | null;
      platform?: string;
    }> = [];

    render(
      <QueryProvider>
        <AuthProvider disableAutoRefresh>
          <MemoryRouter initialEntries={["/estante/jogando-agora"]}>
            <Routes>
              <Route
                path="/estante/:statusSlug"
                element={
                  <ShelfPage
                    shelf={mockShelfEntries}
                    onCompleteGame={async (entryId, payload) => {
                      completedCalls.push({
                        entryId,
                        completionYear: payload.completionYear,
                        platform: payload.platform,
                      });
                    }}
                  />
                }
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryProvider>
    );

    // Abre o menu suspenso customizado de status
    fireEvent.click(screen.getByRole("button", { name: "Alterar status" }));

    // Seleciona a opção "Zerado"
    fireEvent.click(screen.getByRole("option", { name: /Zerado/i }));

    expect(
      await screen.findByText(/DIÁRIO DE CONCLUSÃO \/\/ ZERADO/i)
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Ano em que zerou"), {
      target: { value: "2025" },
    });
    fireEvent.change(screen.getByLabelText("Plataforma em que zerou"), {
      target: { value: "PS5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar como zerado" }));

    await waitFor(() => {
      expect(completedCalls).toEqual([
        {
          entryId: mockShelfEntries[0]!.id,
          completionYear: 2025,
          platform: "PS5",
        },
      ]);
    });
  });

  test("permite filtrar por gênero, data, tipo de jogo e alternar entre visualização em galeria e lista", () => {
    renderShelf("/estante/jogando-agora", richShelfEntries);

    expect(screen.getByText("Clair Obscur: Expedition 33")).toBeInTheDocument();
    expect(screen.getByText("The Last of Us Part II")).toBeInTheDocument();
    expect(screen.getByText("Chrono Trigger")).toBeInTheDocument();

    // Filtro de gênero: Shooter -> apenas The Last of Us Part II
    fireEvent.click(screen.getByRole("button", { name: "Filtrar por gênero" }));
    fireEvent.click(screen.getByRole("option", { name: /Shooter/i }));
    expect(screen.getByText("The Last of Us Part II")).toBeInTheDocument();
    expect(screen.queryByText("Chrono Trigger")).not.toBeInTheDocument();

    // Limpa filtros
    fireEvent.click(screen.getByRole("button", { name: /Limpar filtros/i }));
    expect(screen.getByText("Chrono Trigger")).toBeInTheDocument();

    // Filtro de data: Clássicos (antes de 2010) -> apenas Chrono Trigger
    fireEvent.click(screen.getByRole("button", { name: "Filtrar por data" }));
    fireEvent.click(screen.getByRole("option", { name: /Clássicos/i }));
    expect(screen.getByText("Chrono Trigger")).toBeInTheDocument();
    expect(
      screen.queryByText("Clair Obscur: Expedition 33")
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Limpar filtros/i }));

    // Filtro de tipo de jogo: Plataforma PS5 -> apenas The Last of Us Part II
    fireEvent.click(
      screen.getByRole("button", { name: "Filtrar por tipo de jogo" })
    );
    fireEvent.click(screen.getByRole("option", { name: /PS5/i }));
    expect(screen.getByText("The Last of Us Part II")).toBeInTheDocument();
    expect(screen.queryByText("Chrono Trigger")).not.toBeInTheDocument();

    // Alternar para visualização em lista
    fireEvent.click(
      screen.getByRole("button", { name: "Visualização em lista" })
    );
    expect(screen.getByTestId("shelf-list-view")).toBeInTheDocument();
  });

  test("exibe campanhas pausadas na aba /estante/pausados com destaque de Onde parei", () => {
    const pausedShelf: ShelfEntryDto[] = [
      ...mockShelfEntries,
      {
        id: "0193748a-2000-7000-8000-000000000099",
        gameId: "0193748a-1000-7000-8000-000000000099",
        title: "Persona 5 Royal",
        coverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co1r76.jpg",
        releaseYear: 2019,
        genres: ["RPG"],
        platforms: ["PS5"],
        themes: ["Fantasia"],
        gameModes: [],
        developer: "Atlus",
        platform: "PS5",
        status: "pausados",
        percentageReached: 0,
        totalMinutes: 3000,
        sessionCount: 22,
        lastSessionDate: "2026-09-15",
        lastNote: "Parei antes da dungeon de água — falta pegar a chave azul",
        lastCheckpointNote:
          "Parei antes da dungeon de água — falta pegar a chave azul",
        completion: null,
        logs: [],
        runs: [],
        replayCount: 0,
      },
    ];

    renderShelf("/estante/pausados", pausedShelf);

    expect(screen.getByRole("link", { name: /Pausado/i })).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(screen.getByText("Persona 5 Royal")).toBeInTheDocument();
    expect(screen.getByText("Onde parei")).toBeInTheDocument();
    expect(
      screen.getByText(/Parei antes da dungeon de água — falta pegar a chave azul/)
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retomar" })).toBeInTheDocument();
  });

  test("barra de filtros dinâmicos combina Plataforma, Gênero, Tema e Estúdio, omite Game Mode/Single-player e exibe contador + Limpar filtros", () => {
    renderShelf("/estante/jogando-agora", richShelfEntries);

    expect(screen.getByTestId("shelf-results-counter")).toHaveTextContent(
      "Exibindo 3 de 3 campanhas"
    );
    expect(screen.getByText("Sandfall Interactive")).toBeInTheDocument();
    expect(screen.getByText("Naughty Dog")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Filtrar por modo de jogo" })
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Single-player/i)).not.toBeInTheDocument();

    // Limite de até 2 tags visíveis sem contador +N
    expect(screen.queryAllByText(/^\+\d+$/).length).toBe(0);

    // Combina Estúdio + Tema
    fireEvent.click(screen.getByRole("button", { name: "Filtrar por estúdio" }));
    fireEvent.click(screen.getByRole("option", { name: /Naughty Dog/i }));

    fireEvent.click(screen.getByRole("button", { name: "Filtrar por tema" }));
    fireEvent.click(screen.getByRole("option", { name: /Sobrevivência/i }));

    expect(screen.getByTestId("shelf-results-counter")).toHaveTextContent(
      "Exibindo 1 de 3 campanhas"
    );
    expect(screen.getByText("The Last of Us Part II")).toBeInTheDocument();
    expect(screen.queryByText("Chrono Trigger")).not.toBeInTheDocument();

    // Limpar filtros restaura todos
    fireEvent.click(screen.getByRole("button", { name: /Limpar filtros/i }));
    expect(screen.getByTestId("shelf-results-counter")).toHaveTextContent(
      "Exibindo 3 de 3 campanhas"
    );
    expect(screen.getByText("Chrono Trigger")).toBeInTheDocument();
  });

  test("abre modal de pausa ao escolher Pausado no menu de status, impõe limite de 140 chars e envia checkpoint de despedida", async () => {
    const movedCalls: Array<{
      entryId: string;
      status: string;
      checkpointNote?: string | null;
    }> = [];

    render(
      <QueryProvider>
        <AuthProvider disableAutoRefresh>
          <MemoryRouter initialEntries={["/estante/jogando-agora"]}>
            <Routes>
              <Route
                path="/estante/:statusSlug"
                element={
                  <ShelfPage
                    shelf={mockShelfEntries}
                    onMoveStatus={async (entryId, status, options) => {
                      movedCalls.push({
                        entryId,
                        status,
                        checkpointNote: options?.checkpointNote,
                      });
                    }}
                  />
                }
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Alterar status" }));
    fireEvent.click(screen.getByRole("option", { name: /Pausado/i }));

    expect(
      await screen.findByText(/SAVE POINT \/\/ PAUSAR SEM CULPA/i)
    ).toBeInTheDocument();

    const input = screen.getByLabelText("Checkpoint de despedida") as HTMLTextAreaElement;
    expect(input).toHaveAttribute("maxLength", "140");

    // Testa limite rígido de 140 caracteres
    fireEvent.change(input, { target: { value: "x".repeat(165) } });
    expect(input.value).toHaveLength(140);
    expect(screen.getByTestId("pause-checkpoint-counter")).toHaveTextContent(
      "140/140"
    );

    fireEvent.change(input, {
      target: { value: "Parei antes da dungeon de água — falta pegar a chave azul" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Pausar com checkpoint" })
    );

    await waitFor(() => {
      expect(movedCalls).toEqual([
        {
          entryId: mockShelfEntries[0]!.id,
          status: "pausados",
          checkpointNote:
            "Parei antes da dungeon de água — falta pegar a chave azul",
        },
      ]);
    });
  });

  test("card de Jogando Agora exibe estúdio, tempo jogado, contagem de sessões, média IGDB, última data e fallback sem checkpoint", () => {
    const playingWithoutCheckpoint: ShelfEntryDto = {
      ...mockShelfEntries[0]!,
      id: "playing-rich-no-note",
      developer: "Sandfall Interactive",
      totalMinutes: 150,
      sessionCount: 2,
      lastSessionDate: "2026-12-10",
      timeToBeatNormallyMinutes: 2100,
      lastNote: null,
      lastCheckpointNote: null,
    };

    renderShelf("/estante/jogando-agora", [playingWithoutCheckpoint]);

    const card = within(screen.getByTestId("shelf-card-playing-rich-no-note"));
    expect(card.getByText("Sandfall Interactive")).toBeInTheDocument();
    expect(card.getByText("2h 30m")).toBeInTheDocument();
    expect(card.getByText("2 sessões")).toBeInTheDocument();
    expect(card.getByText("35h")).toBeInTheDocument();
    expect(card.getByText("10/12/2026")).toBeInTheDocument();
    expect(card.getByText("Sem checkpoint salvo ainda")).toBeInTheDocument();
  });

  test("permite ativar Editar em massa na estante para mover status ou remover jogos selecionados", async () => {
    const movedCalls: Array<{ ids: string[]; status: string }> = [];
    const removedCalls: string[][] = [];

    render(
      <QueryProvider>
        <AuthProvider disableAutoRefresh>
          <MemoryRouter initialEntries={["/estante/jogando-agora"]}>
            <Routes>
              <Route
                path="/estante/:statusSlug"
                element={
                  <ShelfPage
                    shelf={richShelfEntries}
                    onBulkMoveStatus={async (ids, status) => {
                      movedCalls.push({ ids, status });
                    }}
                    onBulkRemoveFromShelf={async (ids) => {
                      removedCalls.push(ids);
                    }}
                  />
                }
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Editar em massa" }));
    expect(screen.getByTestId("shelf-bulk-toolbar")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Selecionar Chrono Trigger" }));
    fireEvent.change(screen.getByLabelText("Mover selecionados para"), {
      target: { value: "pausados" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar status" }));

    await waitFor(() => {
      expect(movedCalls).toEqual([
        { ids: ["0193748a-1000-7000-8000-000000000005"], status: "pausados" },
      ]);
    });

    fireEvent.click(screen.getByRole("button", { name: "Selecionar The Last of Us Part II" }));
    fireEvent.click(screen.getByRole("button", { name: "Remover" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar remoção (1)" }));

    await waitFor(() => {
      expect(removedCalls).toEqual([["0193748a-1000-7000-8000-000000000004"]]);
    });
  });

  test("desabilita alteração para Jogando Agora, Pausado e Zerado em jogo não lançado na estante", async () => {
    const unreleasedEntry: ShelfEntryDto = {
      ...mockShelfEntries[0]!,
      id: "0193748a-2000-7000-8000-000000009999",
      gameId: "0193748a-1000-7000-8000-000000009999",
      igdbId: 777900,
      title: "Chrono Odyssey 2027",
      releaseYear: 2027,
      firstReleaseDate: "2027-06-15T00:00:00Z",
      isUnreleased: true,
      status: "quero-jogar",
      totalMinutes: 0,
      sessionCount: 0,
      lastNote: null,
      lastCheckpointNote: null,
    };

    render(
      <QueryProvider>
        <AuthProvider disableAutoRefresh>
          <MemoryRouter initialEntries={["/estante/quero-jogar"]}>
            <Routes>
              <Route
                path="/estante/:statusSlug"
                element={
                  <ShelfPage
                    shelf={[unreleasedEntry]}
                    onMoveStatus={async () => {}}
                  />
                }
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryProvider>
    );

    expect(screen.getByText("Em breve · 2027")).toBeInTheDocument();

    const sessionBtn = screen.getByRole("button", { name: "Registrar sessão" });
    expect(sessionBtn).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Alterar status" }));

    const listbox = await screen.findByRole("listbox", { name: "Alterar status" });
    const wantOption = within(listbox).getByRole("option", { name: /Quero Jogar/i });
    const playingOption = within(listbox).getByRole("option", { name: /Jogando Agora/i });
    const pausedOption = within(listbox).getByRole("option", { name: /Pausado/i });
    const completedOption = within(listbox).getByRole("option", { name: /Zerado/i });

    expect(wantOption).not.toBeDisabled();
    expect(playingOption).toBeDisabled();
    expect(pausedOption).toBeDisabled();
    expect(completedOption).toBeDisabled();
  });

  test("exibe até 3 plataformas principais e Lançamento <ano> nos cards de Quero Jogar", () => {
    const multiPlatformEntry: ShelfEntryDto = {
      ...mockShelfEntries[0]!,
      id: "0193748a-2000-7000-8000-000000009998",
      gameId: "0193748a-1000-7000-8000-000000009998",
      title: "Multi Platform Quest",
      releaseYear: 2013,
      developer: "SCE Santa Monica Studio",
      genres: ["Ação & Combate"],
      platforms: ["PC", "PS5", "PS4", "PS3", "Xbox Series"],
      officialPlatforms: ["PC", "PS5", "PS4", "PS3", "Xbox Series"],
      isUnreleased: false,
      status: "quero-jogar",
      totalMinutes: 0,
      sessionCount: 0,
    };

    const twoPlatformEntry: ShelfEntryDto = {
      ...multiPlatformEntry,
      id: "0193748a-2000-7000-8000-000000009997",
      gameId: "0193748a-1000-7000-8000-000000009997",
      title: "Two Platform Quest",
      releaseYear: 2027,
      firstReleaseDate: "2027-06-15T00:00:00Z",
      platforms: ["PS5", "PC"],
      officialPlatforms: ["PS5", "PC"],
      isUnreleased: true,
    };

    renderShelf("/estante/quero-jogar", [multiPlatformEntry, twoPlatformEntry]);

    const multiCard = screen.getByTestId(`shelf-card-${multiPlatformEntry.id}`);
    expect(multiCard).toHaveTextContent("SCE Santa Monica Studio · Ação & Combate");
    expect(multiCard).toHaveTextContent("Lançamento 2013");
    expect(multiCard).toHaveTextContent("PC · PS5 · PS4");
    expect(multiCard).not.toHaveTextContent("PS3");
    expect(multiCard).not.toHaveTextContent("Xbox Series");
    expect(
      within(multiCard).getByRole("button", { name: "Registrar sessão" })
    ).not.toBeDisabled();

    const twoCard = screen.getByTestId(`shelf-card-${twoPlatformEntry.id}`);
    expect(twoCard).toHaveTextContent("Em breve · 2027");
    expect(twoCard).toHaveTextContent("PC · PS5");
    expect(
      within(twoCard).getByRole("button", { name: "Registrar sessão" })
    ).toBeDisabled();
  });
});
