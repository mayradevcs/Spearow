import { describe, expect, test } from "bun:test";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ShelfPage } from "../../src/features/shelf/ShelfPage";
import { mockAnalytics, mockShelfEntries } from "../../src/shared/api/mockData";

describe("ShelfPage (/estante/:statusSlug)", () => {
  test("exibe 4 abas com contadores, KPIs compactos e cards de Jogando Agora", () => {
    render(
      <MemoryRouter initialEntries={["/estante/jogando-agora"]}>
        <Routes>
          <Route
            path="/estante/:statusSlug"
            element={
              <ShelfPage
                shelf={mockShelfEntries}
                analytics={mockAnalytics}
                onRegisterSession={async () => {}}
                onCompleteGame={async () => {}}
                onMoveStatus={async () => {}}
              />
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole("link", { name: /Jogando/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Quero Jogar/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Finalizados/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Abandonados/i })).toBeInTheDocument();
    expect(screen.getByText("Horas totais")).toBeInTheDocument();
    expect(screen.getByText("Clair Obscur: Expedition 33")).toBeInTheDocument();
  });

  test("exibe painéis expandidos quando ?modo=analytics está ativo", () => {
    render(
      <MemoryRouter initialEntries={["/estante/jogando-agora?modo=analytics"]}>
        <Routes>
          <Route
            path="/estante/:statusSlug"
            element={
              <ShelfPage
                shelf={mockShelfEntries}
                analytics={mockAnalytics}
                onRegisterSession={async () => {}}
                onCompleteGame={async () => {}}
                onMoveStatus={async () => {}}
              />
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Média por gênero")).toBeInTheDocument();
    expect(screen.getByText("Ritmo de sessões")).toBeInTheDocument();
    expect(screen.getByText("Equilíbrio da estante")).toBeInTheDocument();
    expect(screen.getByText("Plataformas")).toBeInTheDocument();
  });
});
