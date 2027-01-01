import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { QueryProvider } from "../../src/app/QueryProvider";
import { AuthProvider, useAuth } from "../../src/app/AuthContext";
import { AppRouter } from "../../src/app/router";
import { InteractiveShowcase } from "../../src/features/landing/components/InteractiveShowcase";
import type { FetchLike } from "../../src/shared/api/apiClient";

describe("Correção de Auth, Landing HUD e Showcase Interativo", () => {
  test("não vaza Landing nem conta conectada enquanto isInitializing verifica o cookie spearow_refresh", async () => {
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

    expect(screen.queryByText(/SEU DIÁRIO DE CAMPANHAS/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Entrar" })).not.toBeInTheDocument();

    resolveRefresh(new Response("Unauthorized", { status: 401 }));

    expect(
      await screen.findByText(/SEU DIÁRIO DE CAMPANHAS/i)
    ).toBeInTheDocument();
  });

  test("quando POST /api/auth/refresh falha, não vaza conta conectada e exibe Landing limpa sem chamar /api/feed", async () => {
    const calledUrls: string[] = [];
    const offlineFetch: FetchLike = async (input) => {
      const url = String(input);
      calledUrls.push(url);
      if (url.endsWith("/api/auth/refresh")) {
        return new Response("Unauthorized", { status: 401 });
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

    expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: "Cadastre-se já" }).length
    ).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole("button", { name: /@/ })).not.toBeInTheDocument();
    expect(calledUrls.some((u) => u.endsWith("/api/feed"))).toBe(false);
    expect(screen.queryByTestId("landing-feed-error")).not.toBeInTheDocument();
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
