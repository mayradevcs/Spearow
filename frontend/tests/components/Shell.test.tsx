import { describe, expect, test } from "bun:test";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Shell } from "../../src/app/Shell";

describe("Shell global", () => {
  test("exibe logo, 3 seções de navegação e pílula do perfil com iniciais e primeiro nome", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Shell
          player={{
            id: "0193748a-0000-7000-8000-000000000001",
            displayName: "Mayra Silva",
            username: "mayra",
            avatarColor: "violet",
          }}
        >
          <div>Conteúdo</div>
        </Shell>
      </MemoryRouter>
    );

    expect(screen.getByText("Spearow")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Início" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Estante" })).toHaveAttribute(
      "href",
      "/estante/jogando-agora"
    );
    expect(screen.getByRole("link", { name: "Catálogo" })).toHaveAttribute(
      "href",
      "/catalogo"
    );
    expect(screen.getByText("MS")).toBeInTheDocument();
    expect(screen.getByText("Mayra")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Mayra/i })).toHaveAttribute(
      "href",
      "/perfil"
    );
  });
});
