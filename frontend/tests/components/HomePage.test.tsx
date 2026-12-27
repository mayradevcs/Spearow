import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthProvider } from "../../src/app/AuthContext";
import { QueryProvider } from "../../src/app/QueryProvider";
import { HomePage, type HomePageProps } from "../../src/features/home/HomePage";
import type { CatalogGameDto, ShelfEntryDto } from "../../src/shared/api/types";
import { mockFriends, mockShelfEntries } from "../fixtures/mockData";

const gta = { id: "gta6", igdbId: 1, title: "Grand Theft Auto VI" } as CatalogGameDto;

const feedItem = (gameTitle: string, extra: object = {}) => ({
  id: gameTitle,
  userId: "amigo",
  displayName: "Amigo",
  username: "amigo",
  gameId: gameTitle,
  gameTitle,
  coverUrl: "capa.jpg",
  action: "LoggedSession",
  platform: "PC",
  durationMinutes: 95,
  checkpointNote: "Consegui escapar",
  occurredAtUtc: "2026-11-28T10:00:00Z",
  ...extra,
});

const entry = (title: string, lastSessionDate: string): ShelfEntryDto => ({
  ...mockShelfEntries[0]!,
  id: title,
  gameId: title,
  title,
  status: "jogando-agora",
  lastSessionDate,
});

const highlights = {
  topGames: [{ gameId: "celeste", title: "Celeste", coverUrl: null, playerCount: 4, playingNowCount: 3, playingNowNames: ["Marina"] }],
  featured: { playingNow: 8, completed: 0, wantToPlay: 21 },
};

const upcoming = {
  igdbId: 999,
  title: "Fable",
  coverUrl: "fable.jpg",
  firstReleaseDate: "2027-02-23T00:00:00+00:00",
  platforms: ["PS5"],
};

const originalFetch = globalThis.fetch;

beforeEach(() => {
  globalThis.fetch = mock(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/api/community/highlights")) return Response.json(highlights);
    if (url.includes("/api/games/upcoming")) return Response.json({ items: [upcoming] });
    if (url.includes("/api/friends/feed")) {
      return Response.json({
        items: [feedItem("Hades"), feedItem("Doom", { action: "CompletedGame", durationMinutes: null, checkpointNote: null })],
      });
    }
    return new Response(null, { status: 404 });
  }) as unknown as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = originalFetch;
});

function renderHome(props: Partial<HomePageProps> = {}) {
  return render(
    <QueryProvider>
      <AuthProvider disableAutoRefresh>
        <MemoryRouter>
          <HomePage
            shelf={mockShelfEntries}
            friends={mockFriends}
            onSearchIgdb={async () => [gta]}
            onAddToShelf={async () => {}}
            {...props}
          />
        </MemoryRouter>
      </AuthProvider>
    </QueryProvider>
  );
}

const featuredButton = async () =>
  within(await screen.findByRole("region", { name: gta.title })).getByRole("button", { name: "Quero jogar" });

describe("HomePage (/)", () => {
  test("adiciona o destaque à estante com o jogo vindo da busca", async () => {
    const onAddToShelf = mock(async () => {});
    renderHome({ onAddToShelf });
    fireEvent.click(await featuredButton());
    await waitFor(() =>
      expect(onAddToShelf).toHaveBeenCalledWith({ gameId: "gta6", game: gta, platform: "", status: "quero-jogar" })
    );
  });

  test("avisa quando a busca não encontra o destaque", async () => {
    renderHome({ onSearchIgdb: async () => [] });
    fireEvent.click(await featuredButton());
    expect(await screen.findByText(/Não foi possível adicionar agora/)).toBeInTheDocument();
  });

  test("em Continuar mostra só o jogo jogado por último", () => {
    renderHome({ shelf: [entry("Antigo", "2026-10-01"), entry("Recente", "2026-11-20")] });
    expect(screen.getByRole("button", { name: "Recente" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Antigo" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver todos (2) →" })).toBeInTheDocument();
  });

  test("a roleta pede pelo menos 3 jogos na lista escolhida", () => {
    renderHome({ shelf: [entry("Um", "2026-11-01")] });
    expect(screen.getByText("Escolha listas com 3 jogos ou mais")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sortear um jogo" })).not.toBeInTheDocument();
  });

  test("mostra as novidades dos amigos, com o save slot só na jogatina", async () => {
    renderHome();
    expect(await screen.findByText("Hades")).toBeInTheDocument();
    expect(screen.getByText("“Consegui escapar”")).toBeInTheDocument();
    expect(screen.getByText("Doom").parentElement).toHaveTextContent("zerou Doom no PC");
  });

  test("a capa de um amigo abre as informações do jogo", async () => {
    renderHome();
    fireEvent.click(await screen.findByRole("button", { name: "Ver Hades" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("Hades");
  });

  test("Continuar não tem seletor de status", () => {
    renderHome({ shelf: [entry("Recente", "2026-11-20")] });
    expect(screen.queryByRole("button", { name: /^Jogando$/ })).not.toBeInTheDocument();
  });

  test("mostra os mais jogados e quem está jogando agora", async () => {
    renderHome();
    expect(await screen.findByText("Celeste")).toBeInTheDocument();
    expect(screen.getByText("4 pessoas")).toBeInTheDocument();
    expect(screen.getByText("Marina").parentElement).toHaveTextContent("Marina e mais 2 jogando agora");
  });

  test("o destaque não mostra contagem zerada", async () => {
    renderHome();
    expect(await screen.findByText("querem jogar", { exact: false })).toBeInTheDocument();
    expect(screen.queryByText("zeraram", { exact: false })).not.toBeInTheDocument();
  });

  test("em Chegando mostra a data e adiciona à lista Quero jogar", async () => {
    const onAddToShelf = mock(async () => {});
    renderHome({ onAddToShelf, shelf: [entry("Um", "2026-11-01")] });
    expect(await screen.findByText("23 fev 2027")).toBeInTheDocument();
    const buttons = screen.getAllByRole("button", { name: "Quero jogar" });
    fireEvent.click(buttons[buttons.length - 1]!);
    await waitFor(() =>
      expect(onAddToShelf).toHaveBeenCalledWith(expect.objectContaining({ gameId: "999", platform: "", status: "quero-jogar" }))
    );
  });

  test("sorteia na primeira visita e avisa quando não consegue começar", async () => {
    const queue = ["Um", "Dois", "Três"].map((title) => ({ ...entry(title, "2026-11-01"), status: "quero-jogar" as const }));
    renderHome({ shelf: queue, onMoveStatus: async () => Promise.reject(new Error("falhou")) });
    fireEvent.click(screen.getByRole("button", { name: "Sortear um jogo" }));
    fireEvent.click(await screen.findByRole("button", { name: "Começar" }));
    // Saindo de Quero Jogar, a plataforma é perguntada antes de gravar.
    const prompt = await screen.findByRole("dialog", { name: "Em qual plataforma?" });
    fireEvent.click(within(prompt).getByRole("radio", { name: "PC" }));
    expect(await within(prompt).findByRole("alert")).toHaveTextContent("falhou");
  });

  test("estante vazia mostra o convite de primeiro jogo", () => {
    renderHome({ shelf: [] });
    expect(screen.getByTestId("community_invite_card")).toBeInTheDocument();
    expect(screen.queryByText("Continuar")).not.toBeInTheDocument();
  });

  test("não mostra nada enquanto a estante carrega", () => {
    const { container } = renderHome({ shelf: [], isShelfLoading: true });
    expect(container).toBeEmptyDOMElement();
  });
});
