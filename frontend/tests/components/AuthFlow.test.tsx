import { afterEach, describe, expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { QueryProvider } from "../../src/app/QueryProvider";
import { AuthProvider, useAuth } from "../../src/app/AuthContext";
import { RequireAuth } from "../../src/app/routes/AuthGuard";
import { Shell } from "../../src/app/layouts/Shell";
import { AuthPage, ConfirmEmailPage } from "../../src/features/auth";
import type { FetchLike } from "../../src/shared/api/apiClient";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function renderWithAuth(
  initialEntries: string[],
  fetchImpl: FetchLike,
  children: React.ReactNode
) {
  return render(
    <QueryProvider>
      <AuthProvider disableAutoRefresh fetchImpl={fetchImpl}>
        <MemoryRouter initialEntries={initialEntries}>{children}</MemoryRouter>
      </AuthProvider>
    </QueryProvider>
  );
}

describe("Fluxo completo de Autenticação", () => {
  test("Login com HTTP 403 exibe aviso específico de e-mail não confirmado (sem tratar como senha incorreta)", async () => {
    const mockFetch: FetchLike = async () =>
      new Response("", { status: 403, statusText: "Forbidden" });

    const { container } = renderWithAuth(
      ["/login"],
      mockFetch,
      <Routes>
        <Route path="/login" element={<AuthPage initialMode="login" />} />
      </Routes>
    );

    fireEvent.change(screen.getByLabelText("E-mail"), {
      target: { value: "mayra@exemplo.com" },
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "SenhaSegura123" },
    });
    fireEvent.submit(container.querySelector("form")!);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/e-mail ainda não foi confirmado/i);
    expect(alert).not.toHaveTextContent(/senha inválida|senha incorreta/i);
  });

  test("Login com HTTP 428 pede o código e o envia junto de e-mail e senha", async () => {
    const bodies: string[] = [];
    const mockFetch: FetchLike = async (_input, init) => {
      bodies.push(String(init?.body));
      return new Response("", { status: bodies.length === 1 ? 428 : 422 });
    };

    const { container } = renderWithAuth(
      ["/login"],
      mockFetch,
      <Routes>
        <Route path="/login" element={<AuthPage initialMode="login" />} />
      </Routes>
    );

    fireEvent.change(screen.getByLabelText("E-mail"), {
      target: { value: "mayra@exemplo.com" },
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "SenhaSegura123" },
    });
    fireEvent.submit(container.querySelector("form")!);

    fireEvent.change(await screen.findByLabelText("Código de 6 dígitos"), {
      target: { value: "123456" },
    });
    fireEvent.submit(container.querySelector("form")!);

    expect(await screen.findByRole("alert")).toHaveTextContent("Código inválido.");
    expect(bodies[0]).not.toContain("twoFactorCode");
    expect(JSON.parse(bodies[1])).toEqual({
      email: "mayra@exemplo.com",
      password: "SenhaSegura123",
      twoFactorCode: "123456",
    });
  });

  test("Cadastro (HTTP 201) não autentica automaticamente e instrui usuário a checar o e-mail", async () => {
    const mockFetch: FetchLike = async () =>
      new Response("", { status: 201, statusText: "Created" });

    function AuthProbe() {
      const { accessToken, isAuthenticated } = useAuth();
      return (
        <div>
          <span data-testid="auth-state">
            {isAuthenticated ? accessToken : "guest"}
          </span>
          <AuthPage initialMode="register" />
        </div>
      );
    }

    const { container } = renderWithAuth(
      ["/register"],
      mockFetch,
      <Routes>
        <Route path="/register" element={<AuthProbe />} />
      </Routes>
    );

    fireEvent.change(screen.getByLabelText("Nome de exibição"), {
      target: { value: "Mayra Silva" },
    });
    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "mayra" },
    });
    fireEvent.change(screen.getByLabelText("E-mail"), {
      target: { value: "mayra@exemplo.com" },
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "SenhaSegura123" },
    });
    fireEvent.submit(container.querySelector("form")!);

    const statusBox = await screen.findByRole("status");
    expect(statusBox).toHaveTextContent(/Confirme seu e-mail/i);
    expect(statusBox).toHaveTextContent("mayra@exemplo.com");
    expect(screen.getByTestId("auth-state")).toHaveTextContent("guest");
  });

  test("Rota /confirm-email lê token da query string, envia POST /api/auth/confirm-email e redireciona para /login?confirmed=1", async () => {
    let capturedUrl = "";
    let capturedBody = "";

    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      capturedUrl = String(input);
      capturedBody = String(init?.body ?? "");
      return new Response(null, { status: 204 });
    }) as typeof fetch;

    renderWithAuth(
      ["/confirm-email?token=abc-123"],
      globalThis.fetch as FetchLike,
      <Routes>
        <Route path="/confirm-email" element={<ConfirmEmailPage />} />
        <Route path="/login" element={<AuthPage initialMode="login" />} />
      </Routes>
    );

    const banner = await screen.findByText(/E-mail confirmado com sucesso/i);
    expect(banner).toBeInTheDocument();
    expect(capturedUrl).toBe("/api/auth/confirm-email");
    expect(JSON.parse(capturedBody)).toEqual({ token: "abc-123" });
  });

  test("Botão Sair na navbar chama POST /api/auth/logout com credentials include antes de limpar sessão em memória", async () => {
    const events: string[] = [];

    const mockFetch: FetchLike = async (input, init) => {
      const url = String(input);
      if (url === "/api/auth/login") {
        return new Response(
          JSON.stringify({
            accessToken: "jwt-abc",
            playerId: "0193748a-0000-7000-8000-000000000001",
            displayName: "Mayra Silva",
            username: "mayra",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url === "/api/auth/logout") {
        expect(init?.credentials).toBe("include");
        events.push("logout-api-called");
        return new Response(null, { status: 204 });
      }
      return new Response(null, { status: 404 });
    };

    function NavbarLogoutHarness() {
      const { player, isAuthenticated, login, logout } = useAuth();
      return (
        <Shell
          onOpenLogin={() => {}}
          onOpenRegister={() => {}}
          player={player}
          isAuthenticated={isAuthenticated}
          onLogout={async () => {
            await logout();
            events.push("session-cleared");
          }}
        >
          <button
            type="button"
            onClick={() =>
              void login({ email: "mayra@exemplo.com", password: "SenhaSegura123" })
            }
          >
            Simular Login
          </button>
          <span data-testid="session-status">
            {isAuthenticated ? "authenticated" : "anonymous"}
          </span>
        </Shell>
      );
    }

    renderWithAuth(
      ["/"],
      mockFetch,
      <Routes>
        <Route path="/" element={<NavbarLogoutHarness />} />
      </Routes>
    );

    fireEvent.click(screen.getByRole("button", { name: "Simular Login" }));
    await waitFor(() => {
      expect(screen.getByTestId("session-status")).toHaveTextContent(
        "authenticated"
      );
    });

    fireEvent.click(screen.getByRole("button", { name: /@mayra/i }));
    fireEvent.click(screen.getByRole("button", { name: "Sair" }));
    await waitFor(() => {
      expect(screen.getByTestId("session-status")).toHaveTextContent(
        "anonymous"
      );
    });

    expect(events).toEqual(["logout-api-called", "session-cleared"]);
  });

  test("RequireAuth aguarda isInitializing (refresh pendente) antes de redirecionar de /perfil", async () => {
    let resolveRefresh!: (res: Response) => void;
    const mockFetch: FetchLike = (input) => {
      const url = String(input);
      if (url === "/api/auth/refresh") {
        return new Promise<Response>((resolve) => {
          resolveRefresh = resolve;
        });
      }
      if (url === "/api/profile") {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              id: "0193748a-0000-7000-8000-000000000001",
              displayName: "Mayra Silva",
              username: "mayra",
              avatarUrl: null,
              email: "mayra@exemplo.com",
              emailConfirmed: true,
              bio: null,
              favoritePlatform: null,
              isProfilePublic: true,
              favoriteGenre: null,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          )
        );
      }
      return Promise.resolve(new Response(null, { status: 404 }));
    };

    render(
      <QueryProvider>
        <AuthProvider fetchImpl={mockFetch}>
          <MemoryRouter initialEntries={["/perfil"]}>
            <Routes>
              <Route element={<RequireAuth returnTo="/perfil" requirePlayer />}>
                <Route path="/perfil" element={<div>Perfil carregado</div>} />
              </Route>
              <Route path="/login" element={<div>Tela de login</div>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryProvider>
    );

    expect(screen.queryByText("Perfil carregado")).not.toBeInTheDocument();
    expect(screen.queryByText("Tela de login")).not.toBeInTheDocument();

    resolveRefresh(
      new Response(
        JSON.stringify({
          accessToken: "jwt-refreshed",
          playerId: "0193748a-0000-7000-8000-000000000001",
          displayName: "Mayra Silva",
          username: "mayra",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    expect(await screen.findByText("Perfil carregado")).toBeInTheDocument();
    expect(screen.queryByText("Tela de login")).not.toBeInTheDocument();
  });

  test("RequireAuth redireciona para /login quando refresh retorna 401 e isInitializing vira false", async () => {
    const mockFetch: FetchLike = async (input) => {
      if (String(input) === "/api/auth/refresh") {
        return new Response(null, { status: 401 });
      }
      return new Response(null, { status: 404 });
    };

    render(
      <QueryProvider>
        <AuthProvider fetchImpl={mockFetch}>
          <MemoryRouter initialEntries={["/perfil"]}>
            <Routes>
              <Route element={<RequireAuth returnTo="/perfil" requirePlayer />}>
                <Route path="/perfil" element={<div>Perfil carregado</div>} />
              </Route>
              <Route path="/login" element={<div>Tela de login</div>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryProvider>
    );

    expect(await screen.findByText("Tela de login")).toBeInTheDocument();
    expect(screen.queryByText("Perfil carregado")).not.toBeInTheDocument();
  });
});
