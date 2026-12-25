import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { Shell } from "../../src/app/layouts/Shell";

describe("Shell global (HUD)", () => {
  test("visitante deslogado vê apenas logo Spearow, Entrar e Cadastre-se já (sem pílula de conta conectada)", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Shell
          player={null}
          isAuthenticated={false}
          onOpenLogin={() => {}}
          onOpenRegister={() => {}}
        >
          <div>Conteúdo</div>
        </Shell>
      </MemoryRouter>
    );

    expect(screen.getByText("Spearow")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacidade" })).toHaveAttribute(
      "href",
      "/privacidade"
    );
    expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Cadastre-se já" })
    ).toBeInTheDocument();

    expect(screen.queryByRole("link", { name: "Estante" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sair" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Registrar Jogatina/i })
    ).not.toBeInTheDocument();
  });

  test("mesmo se player não for nulo, isAuthenticated=false não vaza pílula de conta conectada", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Shell
          player={{
            id: "0193748a-0000-7000-8000-000000000001",
            displayName: "Mayra Silva",
            username: "mayra",
          }}
          isAuthenticated={false}
          onOpenLogin={() => {}}
          onOpenRegister={() => {}}
        >
          <div>Conteúdo</div>
        </Shell>
      </MemoryRouter>
    );

    expect(screen.queryByText("@mayra")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Cadastre-se já" })
    ).toBeInTheDocument();
  });

  test("usuário autenticado vê navegação, atalho Registrar Jogatina (Ctrl+K), @username real e Sair", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Shell
          onOpenLogin={() => {}}
          onOpenRegister={() => {}}
          isAuthenticated
          player={{
            id: "0193748a-0000-7000-8000-000000000001",
            displayName: "Mayra Silva",
            username: "mayra",
          }}
          onLogout={() => {}}
          onOpenCommandPalette={() => {}}
        >
          <div>Conteúdo</div>
        </Shell>
      </MemoryRouter>
    );

    expect(screen.getByText("Spearow")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacidade" })).toHaveAttribute(
      "href",
      "/privacidade"
    );
    expect(screen.getByRole("link", { name: "Início" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Estante" })).toHaveAttribute(
      "href",
      "/estante/jogando-agora"
    );
    expect(screen.getByRole("link", { name: "Catálogo" })).toHaveAttribute(
      "href",
      "/catalogo"
    );
    expect(screen.getByRole("link", { name: "Feed" })).toHaveAttribute(
      "href",
      "/feed"
    );
    expect(
      screen.getByRole("button", { name: /Registrar Jogatina \(Ctrl\+K\)/i })
    ).toBeInTheDocument();
    expect(screen.getByText("MS")).toBeInTheDocument();
    expect(screen.getByText("@mayra")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sair" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /@mayra/i }));
    expect(screen.getByRole("link", { name: "Meu perfil" })).toHaveAttribute(
      "href",
      "/perfil"
    );
    expect(screen.getByRole("link", { name: "Configurações" })).toHaveAttribute(
      "href",
      "/configuracoes"
    );
    expect(screen.getByRole("button", { name: "Sair" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Entrar" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Cadastre-se já" })
    ).not.toBeInTheDocument();
  });
});
