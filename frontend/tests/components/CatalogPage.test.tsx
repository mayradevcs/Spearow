import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { CatalogPage } from "../../src/features/catalog/CatalogPage";
import { mockCatalogGames, mockShelfEntries } from "../fixtures/mockData";
import type {
  CatalogGameDto,
  GenreDiscoverySectionDto,
  ShelfStatusSlug,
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
    expect(screen.getAllByText(/Média 35h p\/ zerar/i).length).toBeGreaterThan(0);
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
      platforms: ["Switch"],
      officialPlatforms: ["Switch"],
      availableShelfPlatforms: ["Switch", "Emulador"],
      themes: ["Fantasia", "Mundo Aberto"],
      gameModes: [],
      timeToBeatHastilyMinutes: 3000,
      timeToBeatNormallyMinutes: 5880,
      timeToBeatCompletelyMinutes: 11400,
      mainStoryMinutes: 3000,
      explorerMinutes: 5880,
      completionistMinutes: 11400,
      durationSource: "seed",
      summary: "Explore livremente o vasto reino de Hyrule.",
      developer: "Nintendo EPD",
      registeredPlatforms: [],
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

    const searchInput = screen.getByLabelText("Buscar campanhas no catálogo");
    fireEvent.change(searchInput, { target: { value: "Zelda" } });

    expect(
      await screen.findByText("The Legend of Zelda: Breath of the Wild")
    ).toBeInTheDocument();
    expect(screen.getByText(/Média 50h p\/ zerar/i)).toBeInTheDocument();
    expect(screen.getByText("Switch")).toBeInTheDocument();
    expect(screen.getByText("Nintendo EPD")).toBeInTheDocument();
    expect(screen.queryByText(/Single-player/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Adicionar à estante" }));

    // Modal de dossiê exibe sinopse, tempos médios e plataformas oficiais
    expect(
      await screen.findByText(/Explore livremente o vasto reino de Hyrule\./)
    ).toBeInTheDocument();
    expect(screen.getAllByText("Nintendo EPD").length).toBeGreaterThanOrEqual(2);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("50h")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Plataforma"), {
      target: { value: "Switch" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));

    await waitFor(() => {
      expect(addedPayloads).toEqual([
        { gameId: "1022", igdbId: 1022, platform: "Switch" },
      ]);
    });
  });

  test("permite adicionar jogo diretamente como Zerado informando ano e plataforma no dossiê", async () => {
    const addedPayloads: {
      gameId: string;
      platform: string;
      status: ShelfStatusSlug;
      completionYear?: number | null;
    }[] = [];

    render(
      <MemoryRouter initialEntries={["/catalogo"]}>
        <CatalogPage
          catalog={[mockCatalogGames[4]!]}
          shelf={[]}
          onAddToShelf={async (payload) => {
            addedPayloads.push({
              gameId: payload.gameId,
              platform: payload.platform,
              status: payload.status,
              completionYear: payload.completionYear,
            });
          }}
        />
      </MemoryRouter>
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Adicionar à estante" })
    );

    fireEvent.change(screen.getByLabelText("Status inicial"), {
      target: { value: "finalizados" },
    });
    fireEvent.change(screen.getByLabelText("Plataforma"), {
      target: { value: "Emulador" },
    });
    fireEvent.change(screen.getByLabelText("Ano em que zerou"), {
      target: { value: "2023" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));

    await waitFor(() => {
      expect(addedPayloads).toEqual([
        {
          gameId: mockCatalogGames[4]!.id,
          platform: "Emulador",
          status: "finalizados",
          completionYear: 2023,
        },
      ]);
    });
  });

  test("exibe mainStoryMinutes, explorerMinutes e completionistMinutes do seed no dossiê e não faz fallback de explorador para main story", async () => {
    const spiderMan: CatalogGameDto = {
      id: "19560",
      igdbId: 19560,
      title: "Marvel's Spider-Man",
      slug: "marvels-spider-man",
      coverUrl: "",
      releaseYear: 2018,
      genres: ["Aventura"],
      platforms: ["PS4"],
      officialPlatforms: ["PS4"],
      availableShelfPlatforms: ["PS4", "Emulador"],
      themes: ["Ação"],
      gameModes: [],
      mainStoryMinutes: 990,
      explorerMinutes: 1440,
      completionistMinutes: 1920,
      durationSource: "seed",
      developer: "Insomniac Games",
      registeredPlatforms: [],
    };

    const igdbOnlyGame: CatalogGameDto = {
      id: "999001",
      igdbId: 999001,
      title: "Unknown Indie Gem",
      slug: "unknown-indie-gem",
      coverUrl: "",
      releaseYear: 2025,
      genres: ["Indie"],
      platforms: ["PC"],
      officialPlatforms: ["PC"],
      availableShelfPlatforms: ["PC", "Emulador"],
      themes: [],
      gameModes: [],
      mainStoryMinutes: 1140,
      explorerMinutes: null,
      completionistMinutes: 1860,
      durationSource: "igdb",
      developer: "Indie Dev",
      registeredPlatforms: [],
    };

    render(
      <MemoryRouter initialEntries={["/catalogo"]}>
        <CatalogPage
          catalog={[spiderMan, igdbOnlyGame]}
          shelf={[]}
          onAddToShelf={async () => {}}
        />
      </MemoryRouter>
    );

    const inspectButtons = await screen.findAllByRole("button", {
      name: "Adicionar à estante",
    });
    fireEvent.click(inspectButtons[0]!);

    const spiderDialog = await screen.findByRole("dialog");
    expect(within(spiderDialog).getByText("16h")).toBeInTheDocument();
    expect(within(spiderDialog).queryByText("16h 30m")).not.toBeInTheDocument();
    expect(within(spiderDialog).getByText("24h")).toBeInTheDocument();
    expect(within(spiderDialog).getByText("32h")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Fechar detalhes do jogo" })
    );

    const inspectButtonsAfterClose = await screen.findAllByRole("button", {
      name: "Adicionar à estante",
    });
    fireEvent.click(inspectButtonsAfterClose[1]!);

    const indieDialog = await screen.findByRole("dialog");
    expect(within(indieDialog).getByText("19h")).toBeInTheDocument();
    expect(within(indieDialog).getByText("31h")).toBeInTheDocument();
    expect(within(indieDialog).getByText("—")).toBeInTheDocument();
  });
});
