import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { QueryProvider } from "../../src/app/QueryProvider";
import { AuthProvider, useAuth } from "../../src/app/AuthContext";
import { AppRouter } from "../../src/app/router";
import { InteractiveShowcase } from "../../src/features/landing/components/InteractiveShowcase";
import type { FetchLike } from "../../src/shared/api/apiClient";
import type { FeedSessionItemDto } from "../../src/shared/api/types";

describe("Correção de Auth, Landing HUD e Showcase Interativo", () => {
  test("exibe HudBootLoader enquanto isInitializing verifica o cookie spearow_refresh", async () => {
    let resolveRefresh!: (res: Response) => void;
    const pendingFetch: FetchLike = (input) => {
      if (String(input).endsWith("/api/auth/refresh")) {
        return new Promise<Response>((resolve) => {
          resolveRefresh = resolve;
        });
      }
      return Promise.resolve(new Response("[]", { status: 200 }));
    };

    render(
      <QueryProvider>
        <AuthProvider fetchImpl={pendingFetch}>
          <MemoryRouter initialEntries={["/"]}>
            <AppRouter />
          </MemoryRouter>
        </AuthProvider>
      </QueryProvider>
    );

    expect(screen.getByTestId("hud-boot-loader")).toBeInTheDocument();
    expect(screen.queryByText(/SEU DIÁRIO DE CAMPANHAS/i)).not.toBeInTheDocument();
    expect(screen.queryByText("@mayra")).not.toBeInTheDocument();

    resolveRefresh(new Response("Unauthorized", { status: 401 }));

    await waitFor(() => {
      expect(screen.queryByTestId("hud-boot-loader")).not.toBeInTheDocument();
    });
    expect(screen.getByText(/SEU DIÁRIO DE CAMPANHAS/i)).toBeInTheDocument();
  });

  test("quando POST /api/auth/refresh falha e /api/feed está offline, não vaza conta conectada e exibe Landing + feed vazio limpo", async () => {
    const offlineFetch: FetchLike = async (input) => {
      const url = String(input);
      if (url.endsWith("/api/auth/refresh")) {
        return new Response("Unauthorized", { status: 401 });
      }
      if (url.endsWith("/api/feed")) {
        return new Response("Service Unavailable", { status: 503 });
      }
      return new Response("Not Found", { status: 404 });
    };

    render(
      <QueryProvider>
        <AuthProvider fetchImpl={offlineFetch}>
          <MemoryRouter initialEntries={["/"]}>
            <AppRouter />
          </MemoryRouter>
        </AuthProvider>
      </QueryProvider>
    );

    expect(
      await screen.findByText(/SEU DIÁRIO DE CAMPANHAS/i)
    ).toBeInTheDocument();

    // Navbar exclusiva de visitante
    expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: "Cadastre-se já" }).length
    ).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("@mayra")).not.toBeInTheDocument();
    expect(screen.queryByText("Mayra")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sair" })).not.toBeInTheDocument();

    // Feed público offline exibe estado de erro explícito sem mascarar como vazio
    expect(await screen.findByTestId("landing-feed-error")).toBeInTheDocument();
    expect(
      screen.getByText(/Não foi possível carregar o feed público agora/i)
    ).toBeInTheDocument();
  });

  test("Landing consome GET /api/feed real abaixo da dobra sem marcar visitante como logado", async () => {
    const realFeed: FeedSessionItemDto[] = [
      {
        id: "feed-real-1",
        playerId: "p-real",
        displayName: "Carlos Mendes",
        username: "carlosm",
        avatarColor: "emerald",
        gameId: "g-real",
        gameTitle: "Chrono Trigger",
        gameCoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co3p7d.jpg",
        platform: "PC",
        durationMinutes: 75,
        checkpointNote: "Atravessei o portal de 600 AD.",
        playedAt: new Date().toISOString(),
      },
    ];

    const feedFetch: FetchLike = async (input) => {
      const url = String(input);
      if (url.endsWith("/api/auth/refresh")) {
        return new Response("Unauthorized", { status: 401 });
      }
      if (url.endsWith("/api/feed")) {
        return new Response(JSON.stringify(realFeed), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("Not Found", { status: 404 });
    };

    render(
      <QueryProvider>
        <AuthProvider fetchImpl={feedFetch}>
          <MemoryRouter initialEntries={["/"]}>
            <AppRouter />
          </MemoryRouter>
        </AuthProvider>
      </QueryProvider>
    );

    expect(await screen.findByText("Chrono Trigger")).toBeInTheDocument();
    expect(screen.getByText("@carlosm")).toBeInTheDocument();
    expect(
      screen.getByText("Atravessei o portal de 600 AD.")
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument();
  });

  test("InteractiveShowcase permite ajustar relógio com snap 15m, respeita limite de 140 chars e simula promoção para Jogando Agora", () => {
    render(<InteractiveShowcase onOpenRegister={() => {}} />);

    const durationDisplay = screen.getByTestId("radial-duration-display");
    expect(durationDisplay).toHaveTextContent("1h 30m");

    fireEvent.click(screen.getByRole("button", { name: "+30m" }));
    expect(durationDisplay).toHaveTextContent("2h");

    const noteInput = screen.getByLabelText(
      /Testar checkpoint de até 140 caracteres/i
    ) as HTMLTextAreaElement;
    fireEvent.change(noteInput, { target: { value: "a".repeat(160) } });
    expect(noteInput.value).toHaveLength(140);
    expect(screen.getByTestId("showcase-checkpoint-counter")).toHaveTextContent(
      "140/140"
    );

    const statusBadge = screen.getByTestId("showcase-status-badge");
    expect(statusBadge).toHaveTextContent("QUERO JOGAR");

    fireEvent.click(
      screen.getByRole("button", { name: /Simular registro \(2h\)/i })
    );
    expect(statusBadge).toHaveTextContent("JOGANDO AGORA");
    expect(
      screen.queryByText(/estrelas|avaliação|cronômetro ao vivo/i)
    ).not.toBeInTheDocument();
  });

  test("isAuthenticated exige estritamente player !== null && accessToken !== null", () => {
    function AuthProbe() {
      const { isAuthenticated, setSession } = useAuth();
      return (
        <div>
          <span data-testid="auth-flag">{String(isAuthenticated)}</span>
          <button
            type="button"
            onClick={() => setSession("only-token", null)}
          >
            Só Token
          </button>
          <button
            type="button"
            onClick={() =>
              setSession(null, {
                id: "1",
                displayName: "Teste",
                username: "teste",
                avatarColor: "violet",
              })
            }
          >
            Só Player
          </button>
          <button
            type="button"
            onClick={() =>
              setSession("valid-token", {
                id: "1",
                displayName: "Teste",
                username: "teste",
                avatarColor: "violet",
              })
            }
          >
            Ambos
          </button>
        </div>
      );
    }

    render(
      <QueryProvider>
        <AuthProvider disableAutoRefresh>
          <AuthProbe />
        </AuthProvider>
      </QueryProvider>
    );

    expect(screen.getByTestId("auth-flag")).toHaveTextContent("false");

    fireEvent.click(screen.getByRole("button", { name: "Só Token" }));
    expect(screen.getByTestId("auth-flag")).toHaveTextContent("false");

    fireEvent.click(screen.getByRole("button", { name: "Só Player" }));
    expect(screen.getByTestId("auth-flag")).toHaveTextContent("false");

    fireEvent.click(screen.getByRole("button", { name: "Ambos" }));
    expect(screen.getByTestId("auth-flag")).toHaveTextContent("true");
  });
});
