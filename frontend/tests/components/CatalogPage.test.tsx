import { useEffect, type ReactNode } from "react";
import { describe, expect, test } from "bun:test";
import { fireEvent, render as renderBase, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { QueryProvider } from "../../src/app/QueryProvider";
import { AuthProvider, useAuth } from "../../src/app/AuthContext";
import { CatalogPage } from "../../src/features/catalog/CatalogPage";
import { mockCatalogGames, mockShelfEntries } from "../fixtures/mockData";
import type {
  CatalogGameDto,
  ShelfStatusSlug,
} from "../../src/shared/api/types";

function SignedIn({ children }: { children: ReactNode }) {
  const { setSession, isAuthenticated } = useAuth();
  useEffect(() => {
    setSession("fake-jwt-token", { id: "p1", displayName: "Mayra", username: "mayra" });
  }, [setSession]);
  return isAuthenticated ? children : null;
}

const render = (ui: Parameters<typeof renderBase>[0]) =>
  renderBase(ui, {
    wrapper: ({ children }) => (
      <QueryProvider>
        <AuthProvider disableAutoRefresh fetchImpl={async () => new Response("{}", { status: 200 })}>
          <SignedIn>{children}</SignedIn>
        </AuthProvider>
      </QueryProvider>
    ),
  });

const chooseStatus = (name: string) =>
  fireEvent.click(within(screen.getByRole("radiogroup", { name: "Status inicial" })).getByRole("radio", { name }));
const choosePlatform = (name: string) =>
  fireEvent.click(within(screen.getByRole("radiogroup", { name: "Selecionar plataforma" })).getByRole("radio", { name }));

describe("CatalogPage (/catalogo)", () => {
  test("fileiras só trazem o que não está na estante; a busca mostra o status; atalhos só sob foco", async () => {
    const completedShelfEntry = {
      ...mockShelfEntries[0]!,
      id: "shelf-elden-zerado",
      gameId: mockCatalogGames[1]!.id,
      title: mockCatalogGames[1]!.title,
      status: "finalizados" as const,
    };
    const added: { platform: string; status: ShelfStatusSlug }[] = [];

    render(
      <MemoryRouter initialEntries={["/catalogo"]}>
        <CatalogPage
          searchDebounceMs={10}
          onSearchIgdb={async () => [mockCatalogGames[1]!]}
          shelf={[completedShelfEntry]}
          onDiscoverGames={async () => [
            { slug: "rpg", name: "RPG", tagline: "Mundos vastos", games: [mockCatalogGames[0]!, mockCatalogGames[1]!] },
            { slug: "indie", name: "Indie", tagline: "Pérolas autorais", games: [mockCatalogGames[2]!] },
          ]}
          onAddToShelf={async (payload) => {
            added.push({ platform: payload.platform, status: payload.status });
          }}
        />
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: "RPG" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Indie" })).toBeInTheDocument();
    expect(screen.queryByText("Mundos vastos")).not.toBeInTheDocument();
    expect(screen.queryByText(mockCatalogGames[1]!.title)).not.toBeInTheDocument();
    expect(screen.getByAltText(mockCatalogGames[0]!.title).parentElement).toHaveClass("aspect-[3/4]");

    // Adicionar pelo card não informa plataforma.
    fireEvent.click(screen.getAllByRole("button", { name: "Quero jogar" })[0]!);
    expect(await screen.findByText(/entrou em Quero Jogar/)).toBeInTheDocument();
    expect(added).toEqual([{ platform: "", status: "quero-jogar" }]);

    const searchInput = screen.getByLabelText("Buscar campanhas no catálogo");
    expect(screen.queryByRole("listbox", { name: "Buscas rápidas" })).not.toBeInTheDocument();
    fireEvent.focus(searchInput);
    expect(screen.getByRole("listbox", { name: "Buscas rápidas" })).toBeInTheDocument();
    fireEvent.blur(searchInput);
    expect(screen.queryByRole("listbox", { name: "Buscas rápidas" })).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: "Elden" } });
    expect(await screen.findByText("Zerado")).toBeInTheDocument();
    expect(screen.getByText(mockCatalogGames[1]!.title)).toBeInTheDocument();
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
    expect(screen.getByText("2017 · ~50h")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Ver detalhes de The Legend of Zelda: Breath of the Wild",
      })
    );

    // Modal de dossiê exibe sinopse, tempos médios e plataformas oficiais
    expect(
      await screen.findByText(/Explore livremente o vasto reino de Hyrule\./)
    ).toBeInTheDocument();
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getAllByText(/Nintendo EPD/).length).toBeGreaterThan(0);
    expect(within(dialog).getByText("~50h")).toBeInTheDocument();

    // Nada vem marcado, e a plataforma só é pedida fora de Quero Jogar.
    expect(screen.getByRole("button", { name: "Salvar Campanha" })).toBeDisabled();
    expect(screen.queryByRole("radiogroup", { name: "Selecionar plataforma" })).not.toBeInTheDocument();
    chooseStatus("Jogando Agora");
    expect(screen.getByRole("button", { name: "Salvar Campanha" })).toBeDisabled();
    choosePlatform("Switch");
    fireEvent.click(screen.getByRole("button", { name: "Salvar Campanha" }));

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
          onDiscoverGames={async () => [
            { slug: "destaques", name: "Destaques", tagline: "", games: [mockCatalogGames[4]!] },
          ]}
          onSearchIgdb={async () => []}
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
      await screen.findByRole("button", {
        name: `Ver detalhes de ${mockCatalogGames[4]!.title}`,
      })
    );

    chooseStatus("Zerado");
    const yearSelect = screen.getByLabelText("Ano em que zerou") as HTMLSelectElement;
    expect(yearSelect.required).toBe(true);
    expect(within(yearSelect).queryByText("Não informar ano")).not.toBeInTheDocument();
    choosePlatform("Emulador");
    fireEvent.change(yearSelect, {
      target: { value: "2023" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Salvar Campanha" }));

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
          onDiscoverGames={async () => [
            { slug: "destaques", name: "Destaques", tagline: "", games: [spiderMan, igdbOnlyGame] },
          ]}
          onSearchIgdb={async () => []}
          shelf={[]}
          onAddToShelf={async () => {}}
        />
      </MemoryRouter>
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Ver detalhes de Marvel's Spider-Man",
      })
    );

    const spiderDialog = await screen.findByRole("dialog");
    expect(within(spiderDialog).getByText("~16h")).toBeInTheDocument();
    expect(within(spiderDialog).queryByText("~16h 30m")).not.toBeInTheDocument();
    expect(within(spiderDialog).getByText("~24h")).toBeInTheDocument();
    expect(within(spiderDialog).getByText("~32h")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Fechar detalhes do jogo" })
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Ver detalhes de Unknown Indie Gem",
      })
    );

    const indieDialog = await screen.findByRole("dialog");
    expect(within(indieDialog).getByText("~19h")).toBeInTheDocument();
    expect(within(indieDialog).getByText("~31h")).toBeInTheDocument();
    // Sem estimativa de explorador, a coluna não aparece.
    expect(within(indieDialog).queryByText("Explorar")).not.toBeInTheDocument();
  });

  test("aplica debounce de 350ms, ignora buscas com menos de 3 caracteres e cancela requisições in-flight com AbortController", async () => {
    const calls: Array<{ query: string; signal?: AbortSignal }> = [];

    const onSearchIgdb = (query: string, signal?: AbortSignal) => {
      calls.push({ query, signal });
      return new Promise<CatalogGameDto[]>((resolve, reject) => {
        signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
        if (query === "Zelda") {
          setTimeout(() => {
            if (!signal?.aborted) {
              resolve([mockCatalogGames[0]!]);
            }
          }, 15);
        }
      });
    };

    render(
      <MemoryRouter initialEntries={["/catalogo"]}>
        <CatalogPage
          shelf={[]}
          onDiscoverGames={async () => []}
          onSearchIgdb={onSearchIgdb}
          onAddToShelf={async () => {}}
        />
      </MemoryRouter>
    );

    const searchInput = screen.getByLabelText("Buscar campanhas no catálogo");

    // Menos de 3 caracteres após trim: não deve disparar busca
    fireEvent.change(searchInput, { target: { value: "  ab  " } });
    await new Promise((r) => setTimeout(r, 420));
    expect(calls).toHaveLength(0);

    // Debounce padrão de 350ms: antes de 350ms não dispara
    fireEvent.change(searchInput, { target: { value: "Hollow" } });
    await new Promise((r) => setTimeout(r, 250));
    expect(calls).toHaveLength(0);

    await waitFor(() => expect(calls).toHaveLength(1), { timeout: 1000 });
    expect(calls[0]!.query).toBe("Hollow");
    expect(calls[0]!.signal?.aborted).toBe(false);

    // Alterar termo aborta requisição in-flight e ignora AbortError sem exibir alerta
    fireEvent.change(searchInput, { target: { value: "Zelda" } });
    await waitFor(() => expect(calls).toHaveLength(2), { timeout: 1000 });
    expect(calls[0]!.signal?.aborted).toBe(true);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("exibe tag Em breve e restringe status inicial a Quero Jogar para jogos não lançados", async () => {
    const unreleasedGame: CatalogGameDto = {
      ...mockCatalogGames[0]!,
      id: "777900",
      igdbId: 777900,
      title: "Chrono Odyssey 2027",
      slug: "chrono-odyssey-2027",
      releaseYear: 2027,
      firstReleaseDate: "2027-06-15T00:00:00Z",
      isUnreleased: true,
    };

    const addedStatuses: ShelfStatusSlug[] = [];

    render(
      <MemoryRouter initialEntries={["/catalogo"]}>
        <CatalogPage
          onSearchIgdb={async () => []}
          shelf={[]}
          onDiscoverGames={async () => [
            {
              slug: "rpg",
              name: "RPG",
              tagline: "Futuros lançamentos",
              games: [unreleasedGame],
            },
          ]}
          onAddToShelf={async (payload) => {
            addedStatuses.push(payload.status);
          }}
        />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Em breve · 2027/)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Ver detalhes de Chrono Odyssey 2027" })
    );

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getAllByText(/Em breve · 2027/).length).toBeGreaterThan(0);

    const statuses = within(within(dialog).getByRole("radiogroup", { name: "Status inicial" }));
    expect(statuses.getByRole("radio", { name: "Quero Jogar" })).toBeEnabled();
    for (const name of ["Jogando Agora", "Pausado", "Zerado"]) {
      expect(statuses.getByRole("radio", { name })).toBeDisabled();
    }
    chooseStatus("Quero Jogar");

    fireEvent.click(within(dialog).getByRole("button", { name: "Salvar Campanha" }));
    await waitFor(() => expect(addedStatuses).toEqual(["quero-jogar"]));
  });
});
