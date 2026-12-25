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
  test("exibe as 4 abas oficiais e cards com capa, título e LastCheckpointNote sem botão redundante Zerar", () => {
    const { container } = renderShelf("/estante/jogando-agora");

    expect(screen.getByRole("link", { name: /Jogando Agora/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Pausado/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Quero Jogar/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Zerados/i })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Abandonados/i })).not.toBeInTheDocument();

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

  test("exibe jogos zerados na aba /estante/zerados com filtro por tier e cards de runs sem permitir registrar nova sessão", () => {
    renderShelf("/estante/zerados");

    expect(screen.getByRole("link", { name: /Zerados/i })).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(
      screen.getByRole("group", { name: "Filtrar por como zerou" })
    ).toBeInTheDocument();
    expect(screen.getByText("Hollow Knight")).toBeInTheDocument();
    expect(screen.getByText("1 zerada")).toBeInTheDocument();
    const hkCard = screen.getByTestId(`shelf-card-${mockShelfEntries[2]!.id}`);
    expect(hkCard).toHaveTextContent("Run #1");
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

    expect(
      screen.getByRole("group", { name: "Filtrar por como zerou" })
    ).toBeInTheDocument();
    expect(screen.getByText("Hollow Knight")).toBeInTheDocument();
    expect(screen.queryByText("Elden Ring")).not.toBeInTheDocument();
  });

  test("lista todas as runs no card de zerado e abre a gaveta pela capa", async () => {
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

    // O jogo aparece em cada ano em que foi zerado, sempre com todas as runs
    const cards = screen.getAllByTestId("shelf-card-ug-re4-5runs");
    expect(cards).toHaveLength(5);
    const card = cards[0]!;
    for (const number of [1, 2, 3, 4, 5]) {
      expect(card).toHaveTextContent(`Run #${number}`);
    }

    fireEvent.click(
      within(card).getByRole("button", { name: "Ver save slots de Resident Evil 4" })
    );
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

  test("permite filtrar por gênero e plataforma e alternar entre visualização em galeria e lista", () => {
    renderShelf("/estante/jogando-agora", richShelfEntries);

    expect(screen.getByText("Clair Obscur: Expedition 33")).toBeInTheDocument();
    expect(screen.getByText("The Last of Us Part II")).toBeInTheDocument();
    expect(screen.getByText("Chrono Trigger")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Filtros" }));

    // Filtro de gênero: Shooter -> apenas The Last of Us Part II
    fireEvent.click(screen.getByRole("button", { name: "Filtrar por gênero" }));
    fireEvent.click(screen.getByRole("option", { name: /Shooter/i }));
    expect(screen.getByText("The Last of Us Part II")).toBeInTheDocument();
    expect(screen.queryByText("Chrono Trigger")).not.toBeInTheDocument();

    // Limpa filtros
    fireEvent.click(screen.getByRole("button", { name: /Limpar filtros/i }));
    expect(screen.getByText("Chrono Trigger")).toBeInTheDocument();

    // Filtro de plataforma: PS5 -> apenas The Last of Us Part II
    fireEvent.click(
      screen.getByRole("button", { name: "Filtrar por plataforma" })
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

  test("exibe campanhas pausadas na aba /estante/pausados com a nota de onde parou", () => {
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
    expect(screen.getByText("Nota")).toBeInTheDocument();
    expect(
      screen.getByText(/Parei antes da dungeon de água — falta pegar a chave azul/)
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retomar" })).toBeInTheDocument();
  });

  test("barra de filtros dinâmicos combina Plataforma, Gênero, Tema e Estúdio, omite Game Mode/Single-player e permite Limpar filtros", () => {
    renderShelf("/estante/jogando-agora", richShelfEntries);

    expect(screen.getAllByTestId(/^shelf-card-/)).toHaveLength(3);
    expect(screen.getByText(/Sandfall Interactive/)).toBeInTheDocument();
    expect(screen.getByText(/Naughty Dog/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Filtros" }));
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

    expect(screen.getAllByTestId(/^shelf-card-/)).toHaveLength(1);
    expect(screen.getByText("The Last of Us Part II")).toBeInTheDocument();
    expect(screen.queryByText("Chrono Trigger")).not.toBeInTheDocument();

    // Limpar filtros restaura todos
    fireEvent.click(screen.getByRole("button", { name: /Limpar filtros/i }));
    expect(screen.getAllByTestId(/^shelf-card-/)).toHaveLength(3);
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
      await screen.findByText("Onde você parou?")
    ).toBeInTheDocument();

    const input = screen.getByLabelText("Onde você parou?") as HTMLTextAreaElement;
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
      screen.getByRole("button", { name: "Pausar" })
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

  test("card de Jogando Agora exibe estúdio, tempo jogado e estimativa, sem nota quando não há checkpoint", () => {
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
    expect(card.getByText(/Sandfall Interactive/)).toBeInTheDocument();
    expect(card.getByText("2h 30m")).toBeInTheDocument();
    expect(card.getByText("~35h")).toBeInTheDocument();
    expect(card.queryByText(/Nota/)).not.toBeInTheDocument();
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

    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Chrono Trigger" }));
    fireEvent.change(screen.getByLabelText("Mover selecionados para"), {
      target: { value: "pausados" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar status" }));

    await waitFor(() => {
      expect(movedCalls).toEqual([
        { ids: ["0193748a-1000-7000-8000-000000000005"], status: "pausados" },
      ]);
    });

    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar The Last of Us Part II" }));
    fireEvent.click(screen.getByRole("button", { name: "Remover" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar remoção (1)" }));

    await waitFor(() => {
      expect(removedCalls).toEqual([["0193748a-1000-7000-8000-000000000004"]]);
    });
  });

  test("não oferece Começar em jogo não lançado na estante", async () => {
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

    expect(screen.queryByRole("button", { name: "Começar" })).toBeNull();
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
    expect(multiCard).toHaveTextContent("Ação & Combate · 2013");
    expect(multiCard).toHaveTextContent("PC · PS5 · PS4");
    expect(multiCard).not.toHaveTextContent("PS3");
    expect(multiCard).not.toHaveTextContent("Xbox Series");
    expect(
      within(multiCard).getByRole("button", { name: "Começar" })
    ).not.toBeDisabled();

    const twoCard = screen.getByTestId(`shelf-card-${twoPlatformEntry.id}`);
    expect(twoCard).toHaveTextContent("Em breve · 2027");
    expect(twoCard).toHaveTextContent("PC · PS5");
    expect(within(twoCard).queryByRole("button", { name: "Começar" })).toBeNull();
  });
});
