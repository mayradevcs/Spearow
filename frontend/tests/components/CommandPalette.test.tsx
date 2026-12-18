import { describe, expect, test } from "bun:test";
import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AuthProvider } from "../../src/app/AuthContext";
import { CommandPalette } from "../../src/features/games";
import type { FetchLike } from "../../src/shared/api/apiClient";
import { mockCatalogGames, mockShelfEntries } from "../fixtures/mockData";
import type { CatalogGameDto } from "../../src/shared/api/types";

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

  test("aplica debounce de 350ms antes de chamar GET /api/games/search e exibe estado de erro se falhar", async () => {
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
          />
        </AuthProvider>
      </TestQueryProvider>
    );

    const input = await screen.findByLabelText("Buscar jogos");
    fireEvent.change(input, { target: { value: "Hollow" } });

    // Antes dos 350ms, nenhuma chamada ao backend deve ter ocorrido
    await new Promise((r) => setTimeout(r, 250));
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

  test("ignora buscas com menos de 3 caracteres após trim", async () => {
    const searchCalls: string[] = [];

    const mockFetch: FetchLike = async (input) => {
      const url = String(input);
      if (url.startsWith("/api/games/search")) {
        searchCalls.push(url);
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
            debounceMs={20}
          />
        </AuthProvider>
      </TestQueryProvider>
    );

    const input = await screen.findByLabelText("Buscar jogos");
    fireEvent.change(input, { target: { value: "  ab  " } });

    await new Promise((r) => setTimeout(r, 80));
    expect(searchCalls).toHaveLength(0);
  });

  test("aborta requisição in-flight ao alterar o termo ou fechar o modal e ignora AbortError", async () => {
    const signals: AbortSignal[] = [];

    const mockFetch: FetchLike = (input, init) => {
      const url = String(input);
      if (!url.startsWith("/api/games/search")) {
        return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
      }
      const signal = init?.signal as AbortSignal;
      signals.push(signal);

      return new Promise<Response>((resolve, reject) => {
        signal.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
        if (url.includes("Zelda")) {
          setTimeout(() => {
            if (!signal.aborted) {
              resolve(
                new Response(JSON.stringify({ items: [mockCatalogGames[0]] }), {
                  status: 200,
                  headers: { "Content-Type": "application/json" },
                })
              );
            }
          }, 20);
        }
      });
    };

    function Harness() {
      const [open, setOpen] = useState(true);
      return (
        <TestQueryProvider>
          <AuthProvider disableAutoRefresh fetchImpl={mockFetch}>
            <CommandPalette
              open={open}
              onOpenChange={setOpen}
              shelf={mockShelfEntries}
              debounceMs={15}
            />
            <button type="button" onClick={() => setOpen(false)}>
              Fechar externo
            </button>
          </AuthProvider>
        </TestQueryProvider>
      );
    }

    render(<Harness />);
    const input = await screen.findByLabelText("Buscar jogos");

    // 1. Dispara busca "Hollow" que fica pendente
    fireEvent.change(input, { target: { value: "Hollow" } });
    await waitFor(() => expect(signals).toHaveLength(1));
    expect(signals[0]!.aborted).toBe(false);

    // 2. Muda termo para "Zelda" — deve abortar a primeira requisição sem mostrar erro
    fireEvent.change(input, { target: { value: "Zelda" } });
    await waitFor(() => expect(signals).toHaveLength(2));
    expect(signals[0]!.aborted).toBe(true);
    expect(
      screen.queryByText("Não foi possível buscar jogos no momento")
    ).not.toBeInTheDocument();

    // 3. Dispara busca "Elden" pendente e fecha o modal — deve abortar a requisição ativa
    fireEvent.change(input, { target: { value: "Elden" } });
    await waitFor(() => expect(signals).toHaveLength(3));
    expect(signals[2]!.aborted).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Fechar busca" }));
    await waitFor(() => expect(signals[2]!.aborted).toBe(true));
  });

  test("exibe apenas informações básicas e abre o pop-up do jogo ao clicar no card", async () => {
    const selectedGames: CatalogGameDto[] = [];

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
            onSelectGame={(game) => {
              selectedGames.push(game);
            }}
            debounceMs={10}
          />
        </AuthProvider>
      </TestQueryProvider>
    );

    expect(await screen.findByText(/Sandfall Interactive/)).toBeInTheDocument();
    expect(screen.queryByText(/Single-player/i)).not.toBeInTheDocument();
    expect(screen.getAllByText("PS5").length).toBeGreaterThan(0);

    // Não deve exibir os botões de ação direta no card da busca
    expect(
      screen.queryByRole("button", { name: "Quero Jogar" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Zerado" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Registrar sessão" })
    ).not.toBeInTheDocument();

    // Clicar no card do jogo dispara onSelectGame
    const gameCardButton = screen.getByRole("button", {
      name: new RegExp(mockCatalogGames[0]!.title, "i"),
    });
    fireEvent.click(gameCardButton);
    expect(selectedGames).toHaveLength(1);
    expect(selectedGames[0]?.id).toBe(mockCatalogGames[0]?.id);
  });
});
