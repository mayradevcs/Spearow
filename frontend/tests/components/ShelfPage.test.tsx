import { describe, expect, test } from "bun:test";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { QueryProvider } from "../../src/app/QueryProvider";
import { AuthProvider } from "../../src/app/AuthContext";
import { ShelfPage } from "../../src/features/shelf/ShelfPage";
import { mockShelfEntries } from "../../src/shared/api/mockData";

function renderShelf(initialEntry: string) {
  return render(
    <QueryProvider>
      <AuthProvider disableAutoRefresh>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route
              path="/estante/:statusSlug"
              element={<ShelfPage shelf={mockShelfEntries} />}
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryProvider>
  );
}

describe("ShelfPage (/estante/:statusSlug)", () => {
  test("exibe as 3 abas oficiais, Ambient Cover Glow e cards com capa, título e LastCheckpointNote", () => {
    const { container } = renderShelf("/estante/jogando-agora");

    expect(screen.getByRole("link", { name: /Jogando Agora/i })).toBeInTheDocument();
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

    // Estritamente proibido exibir notas, estrelas, porcentagens ou cronômetro ao vivo
    expect(container.textContent).not.toMatch(/%/);
    expect(container.textContent).not.toMatch(/estrelas|avaliação|cronômetro/i);
  });

  test("exibe jogos zerados na aba /estante/zerados", () => {
    renderShelf("/estante/zerados");

    expect(screen.getByRole("link", { name: /Zerados/i })).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(screen.getByText("Hollow Knight")).toBeInTheDocument();
    expect(screen.getByText(/Derrotei a Radiance!/)).toBeInTheDocument();
  });
});
