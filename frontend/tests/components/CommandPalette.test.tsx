import { describe, expect, test } from "bun:test";
import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AuthProvider } from "../../src/app/AuthContext";
import { CommandPalette } from "../../src/features/games";
import type { FetchLike } from "../../src/shared/api/apiClient";
import { mockCatalogGames, mockShelfEntries } from "../fixtures/mockData";
import type {
  CatalogGameDto,
  ShelfStatusSlug,
} from "../../src/shared/api/types";

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });
}

function TestQueryProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createTestQueryClient);
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe("CommandPalette (Ctrl+K / Cmd+K)", () => {
  test("abre ao pressionar Ctrl+K ou Cmd+K", async () => {
    const mockFetch: FetchLike = async (input) => {
      const url = String(input);
      if (url.startsWith("/api/games/discover")) {
        return new Response(
          JSON.stringify({
            sections: [
              {
                slug: "destaques",
                name: "Destaques",
                tagline: "Populares",
                games: mockCatalogGames,
              },
            ],
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        );
      }
      return new Response(JSON.stringify(mockCatalogGames), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <TestQueryProvider>
          <AuthProvider disableAutoRefresh fetchImpl={mockFetch}>
            <CommandPalette
              open={open}
              onOpenChange={setOpen}
              shelf={mockShelfEntries}
              onAddToWantToPlay={() => {}}
              onOpenLogSession={() => {}}
              debounceMs={20}
            />
          </AuthProvider>
        </TestQueryProvider>
      );
    }

    render(<Harness />);
    expect(screen.queryByLabelText("Buscar jogos")).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(await screen.findByLabelText("Buscar jogos")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "k", metaKey: true });
    await waitFor(() => {
      expect(screen.queryByLabelText("Buscar jogos")).not.toBeInTheDocument();
    });
  });

  test("aplica debounce de 300ms antes de chamar GET /api/games/search e exibe estado de erro se falhar", async () => {
    const searchCalls: string[] = [];

    const mockFetch: FetchLike = async (input) => {
      const url = String(input);
      if (url.startsWith("/api/games/search")) {
        searchCalls.push(url);
        return new Response("Not Found", { status: 404 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    };

    render(
      <TestQueryProvider>
        <AuthProvider disableAutoRefresh fetchImpl={mockFetch}>
          <CommandPalette
            open
            onOpenChange={() => {}}
            shelf={mockShelfEntries}
            onAddToWantToPlay={() => {}}
            onOpenLogSession={() => {}}
            debounceMs={300}
          />
        </AuthProvider>
      </TestQueryProvider>
    );

    const input = await screen.findByLabelText("Buscar jogos");
    fireEvent.change(input, { target: { value: "Hollow" } });

    // Antes dos 300ms, nenhuma chamada ao backend deve ter ocorrido
    expect(searchCalls).toHaveLength(0);

    await waitFor(
      () => {
        expect(searchCalls).toEqual(["/api/games/search?q=Hollow"]);
      },
      { timeout: 1000 }
    );

    // Sem fallback para mockData: exibe mensagem de erro sem vazar dados fictícios
    expect(
      await screen.findByText("Não foi possível buscar jogos no momento")
    ).toBeInTheDocument();
    expect(screen.queryByText("Hollow Knight")).not.toBeInTheDocument();
  });

  test("permite adicionar em Quero Jogar ou abrir LogSessionModal a partir do resultado", async () => {
    const addedGames: CatalogGameDto[] = [];
    const loggedGames: CatalogGameDto[] = [];

    const mockFetch: FetchLike = async (input) => {
      const url = String(input);
      if (url.startsWith("/api/games/discover")) {
        return new Response(
          JSON.stringify({
            sections: [
              {
                slug: "destaques",
                name: "Destaques",
                tagline: "Populares",
                games: mockCatalogGames,
              },
            ],
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        );
      }
      return new Response(JSON.stringify(mockCatalogGames), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    render(
      <TestQueryProvider>
        <AuthProvider disableAutoRefresh fetchImpl={mockFetch}>
          <CommandPalette
            open
            onOpenChange={() => {}}
            shelf={[]}
            onAddToWantToPlay={(game) => {
              addedGames.push(game);
            }}
            onOpenLogSession={(game) => {
              loggedGames.push(game);
            }}
            debounceMs={10}
          />
        </AuthProvider>
      </TestQueryProvider>
    );

    const wantButtons = await screen.findAllByRole("button", {
      name: "Quero Jogar",
    });
    expect(screen.getByText(/Sandfall Interactive/)).toBeInTheDocument();
    expect(screen.queryByText(/Single-player/i)).not.toBeInTheDocument();
    expect(screen.getAllByText("PS5").length).toBeGreaterThan(0);
    fireEvent.click(wantButtons[0]!);
    expect(addedGames).toHaveLength(1);
    expect(addedGames[0]?.id).toBe(mockCatalogGames[0]?.id);

    const logButtons = screen.getAllByRole("button", {
      name: "Registrar sessão",
    });
    fireEvent.click(logButtons[1]!);
    expect(loggedGames).toHaveLength(1);
    expect(loggedGames[0]?.id).toBe(mockCatalogGames[1]?.id);
  });

  test("permite adicionar um jogo diretamente como Zerado escolhendo ano e plataforma, e alterar o estado de jogo já na estante", async () => {
    const addedWithStatus: {
      gameId: string;
      status: ShelfStatusSlug;
      platform: string;
      completionYear: number | null;
    }[] = [];
    const updatedStatuses: {
      entryId: string;
      status: ShelfStatusSlug;
      platform: string;
      completionYear: number | null;
    }[] = [];

    const mockFetch: FetchLike = async (input) => {
      const url = String(input);
      if (url.startsWith("/api/games/discover")) {
        return new Response(
          JSON.stringify({
            sections: [
              {
                slug: "destaques",
                name: "Destaques",
                tagline: "Populares",
                games: mockCatalogGames,
              },
            ],
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        );
      }
      return new Response(JSON.stringify(mockCatalogGames), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    render(
      <TestQueryProvider>
        <AuthProvider disableAutoRefresh fetchImpl={mockFetch}>
          <CommandPalette
            open
            onOpenChange={() => {}}
            shelf={[mockShelfEntries[0]!]}
            onAddToWantToPlay={() => {}}
            onOpenLogSession={() => {}}
            onAddGameWithStatus={(payload) => {
              addedWithStatus.push({
                gameId: payload.game.id,
                status: payload.status,
                platform: payload.platform,
                completionYear: payload.completionYear,
              });
            }}
            onUpdateGameStatus={(payload) => {
              updatedStatuses.push({
                entryId: payload.entry.id,
                status: payload.status,
                platform: payload.platform,
                completionYear: payload.completionYear,
              });
            }}
            debounceMs={10}
          />
        </AuthProvider>
      </TestQueryProvider>
    );

    const zeradoButtons = await screen.findAllByRole("button", {
      name: "Zerado",
    });
    // mockShelfEntries[0] já está na estante, mockCatalogGames[1] não está
    fireEvent.click(zeradoButtons[1]!);

    const platformSelect = screen.getByLabelText("Plataforma");
    fireEvent.change(platformSelect, { target: { value: "PS5" } });

    const yearSelect = screen.getByLabelText("Ano em que zerou");
    fireEvent.change(yearSelect, { target: { value: "2024" } });

    fireEvent.click(screen.getByRole("button", { name: "Salvar na estante" }));

    await waitFor(() => {
      expect(addedWithStatus).toEqual([
        {
          gameId: mockCatalogGames[1]!.id,
          status: "finalizados",
          platform: "PS5",
          completionYear: 2024,
        },
      ]);
    });

    // Agora altera o estado do jogo já na estante (mockShelfEntries[0])
    fireEvent.click(zeradoButtons[0]!);
    fireEvent.change(screen.getByLabelText("Estado do jogo"), {
      target: { value: "abandonados" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar na estante" }));

    await waitFor(() => {
      expect(updatedStatuses).toEqual([
        {
          entryId: mockShelfEntries[0]!.id,
          status: "abandonados",
          platform: "PC",
          completionYear: null,
        },
      ]);
    });
  });

  test("expõe Emulador e Retrô no seletor Onde vai jogar? e envia playedPlatform ao adicionar em Quero Jogar", async () => {
    const addedWithPlatform: { gameId: string; playedPlatform?: string }[] = [];

    const mockFetch: FetchLike = async (input) => {
      const url = String(input);
      if (url.startsWith("/api/games/discover")) {
        return new Response(
          JSON.stringify({
            sections: [
              {
                slug: "destaques",
                name: "Destaques",
                tagline: "Populares",
                games: mockCatalogGames,
              },
            ],
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        );
      }
      return new Response(JSON.stringify(mockCatalogGames), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    render(
      <TestQueryProvider>
        <AuthProvider disableAutoRefresh fetchImpl={mockFetch}>
          <CommandPalette
            open
            onOpenChange={() => {}}
            shelf={[]}
            onAddToWantToPlay={(game, playedPlatform) => {
              addedWithPlatform.push({ gameId: game.id, playedPlatform });
            }}
            onOpenLogSession={() => {}}
            debounceMs={10}
          />
        </AuthProvider>
      </TestQueryProvider>
    );

    const firstGame = mockCatalogGames[0]!;
    const selector = await screen.findByLabelText(
      `Onde vai jogar ${firstGame.title}?`
    );
    expect(selector).toHaveTextContent("Emulador");
    expect(selector).toHaveTextContent("Retrô");

    fireEvent.change(selector, { target: { value: "Emulador" } });
    const wantButtons = screen.getAllByRole("button", { name: "Quero Jogar" });
    fireEvent.click(wantButtons[0]!);

    expect(addedWithPlatform).toEqual([
      { gameId: firstGame.id, playedPlatform: "Emulador" },
    ]);
  });
});
