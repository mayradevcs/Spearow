import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { CatalogPage } from "../../src/features/catalog/CatalogPage";
import { mockCatalogGames, mockShelfEntries } from "../../src/shared/api/mockData";
import type {
  CatalogGameDto,
  GenreDiscoverySectionDto,
} from "../../src/shared/api/types";

describe("CatalogPage (/catalogo)", () => {
  test("exibe jogos populares separados por gênero com gêneros, plataformas e tempo médio para zerar", async () => {
    const discoverySections: GenreDiscoverySectionDto[] = [
      {
        slug: "rpg",
        name: "RPG",
        tagline: "Mundos vastos e progressão profunda",
        games: [mockCatalogGames[0]!, mockCatalogGames[1]!],
      },
      {
        slug: "indie",
        name: "Indie",
        tagline: "Pérolas autorais",
        games: [mockCatalogGames[2]!],
      },
    ];

    render(
      <MemoryRouter initialEntries={["/catalogo"]}>
        <CatalogPage
          catalog={mockCatalogGames}
          shelf={mockShelfEntries}
          onDiscoverGames={async () => discoverySections}
          onAddToShelf={async () => {}}
        />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", { name: "RPG" })
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Indie" })).toBeInTheDocument();
    expect(screen.getByText(/Na estante: Jogando Agora/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Média ~35h p\/ zerar/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText("PS5").length).toBeGreaterThan(0);

    const coverImg = screen.getByAltText("Clair Obscur: Expedition 33");
    expect(coverImg.parentElement).toHaveClass("aspect-[3/4]");
  });

  test("consulta busca ao vivo da IGDB, abre dossiê completo e envia metadados + plataforma no Lazy Sync", async () => {
    const igdbGame: CatalogGameDto = {
      id: "1022",
      igdbId: 1022,
      title: "The Legend of Zelda: Breath of the Wild",
      slug: "the-legend-of-zelda-breath-of-the-wild",
      coverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co3p2d.jpg",
      releaseYear: 2017,
      genres: ["Aventura", "RPG"],
      officialPlatforms: ["Nintendo Switch", "Wii U"],
      availableShelfPlatforms: ["Nintendo Switch", "Wii U", "Emulador"],
      timeToBeatHastilyMinutes: 3000,
      timeToBeatNormallyMinutes: 5880,
      timeToBeatCompletelyMinutes: 11400,
      summary: "Explore livremente o vasto reino de Hyrule.",
      developer: "Nintendo EPD",
    };

    const addedPayloads: {
      gameId: string;
      igdbId?: number;
      platform: string;
    }[] = [];

    render(
      <MemoryRouter initialEntries={["/catalogo"]}>
        <CatalogPage
          catalog={mockCatalogGames}
          shelf={mockShelfEntries}
          onDiscoverGames={async () => []}
          onSearchIgdb={async (q) =>
            q.toLowerCase().includes("zelda") ? [igdbGame] : []
          }
          onAddToShelf={async (payload) => {
            addedPayloads.push({
              gameId: payload.gameId,
              igdbId: payload.game?.igdbId,
              platform: payload.platform,
            });
          }}
        />
      </MemoryRouter>
    );

    const searchInput = screen.getByLabelText("Buscar campanhas na IGDB");
    fireEvent.change(searchInput, { target: { value: "Zelda" } });

    expect(
      await screen.findByText("The Legend of Zelda: Breath of the Wild")
    ).toBeInTheDocument();
    expect(screen.getByText(/Média ~98h p\/ zerar/i)).toBeInTheDocument();
    expect(screen.getByText("Switch")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Adicionar à estante" }));

    // Modal de dossiê exibe sinopse, tempos médios e plataformas oficiais
    expect(
      await screen.findByText(/Explore livremente o vasto reino de Hyrule\./)
    ).toBeInTheDocument();
    expect(screen.getAllByText("Nintendo EPD").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("~50h")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Plataforma"), {
      target: { value: "Nintendo Switch" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));

    await waitFor(() => {
      expect(addedPayloads).toEqual([
        { gameId: "1022", igdbId: 1022, platform: "Nintendo Switch" },
      ]);
    });
  });
});
