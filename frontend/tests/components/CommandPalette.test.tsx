import { describe, expect, test } from "bun:test";
import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AuthProvider } from "../../src/app/AuthContext";
import { CommandPalette } from "../../src/features/games";
import type { FetchLike } from "../../src/shared/api/apiClient";
import { mockCatalogGames, mockShelfEntries } from "../../src/shared/api/mockData";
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
    const mockFetch: FetchLike = async () =>
      new Response(JSON.stringify(mockCatalogGames), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });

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

  test("aplica debounce de 300ms antes de chamar GET /api/games/search e faz fallback para mockData se falhar", async () => {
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

    // Fallback para mockCatalogGames exibe Hollow Knight
    expect(await screen.findByText("Hollow Knight")).toBeInTheDocument();
  });

  test("permite adicionar em Quero Jogar ou abrir LogSessionModal a partir do resultado", async () => {
    const addedGames: CatalogGameDto[] = [];
    const loggedGames: CatalogGameDto[] = [];

    const mockFetch: FetchLike = async () =>
      new Response(JSON.stringify(mockCatalogGames), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });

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
});
