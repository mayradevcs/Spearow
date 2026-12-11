import { describe, expect, test } from "bun:test";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { CatalogPage } from "../../src/features/catalog/CatalogPage";
import { mockCatalogGames, mockShelfEntries } from "../../src/shared/api/mockData";

describe("CatalogPage (/catalogo)", () => {
  test("mostra badge para jogos na estante e botão Adicionar à estante para os demais", () => {
    render(
      <MemoryRouter initialEntries={["/catalogo"]}>
        <CatalogPage
          catalog={mockCatalogGames}
          shelf={mockShelfEntries}
          onAddToShelf={async () => {}}
        />
      </MemoryRouter>
    );

    expect(screen.getByText(/Na estante: Jogando Agora/i)).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: "Adicionar à estante" }).length
    ).toBeGreaterThan(0);

    const coverImg = screen.getByAltText("Clair Obscur: Expedition 33");
    expect(coverImg.parentElement).toHaveClass("aspect-[2/3]");
  });
});
