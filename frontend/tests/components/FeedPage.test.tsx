import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthProvider } from "../../src/app/AuthContext";
import { QueryProvider } from "../../src/app/QueryProvider";
import { FeedPage } from "../../src/features/feed";
import type { FeedEntry } from "../../src/features/feed/api/feedApi";

function entry(id: string, hoursAgo: number, extra: Partial<FeedEntry> = {}): FeedEntry {
  return {
    id,
    userId: id,
    displayName: `Amigo ${id}`,
    username: id,
    avatarUrl: null,
    gameId: id,
    gameTitle: `Jogo ${id}`,
    coverUrl: null,
    action: "LoggedSession",
    occurredAtUtc: new Date(Date.now() - hoursAgo * 3_600_000).toISOString(),
    platform: "PC",
    durationMinutes: 90,
    checkpointNote: null,
    dlcName: null,
    dlcCoverUrl: null,
    completionTier: null,
    also: null,
    reactions: null,
    isViewer: false,
    ...extra,
  };
}

const originalFetch = globalThis.fetch;
let items: FeedEntry[] = [];
let sent: unknown[] = [];

beforeEach(() => {
  items = [];
  sent = [];
  globalThis.fetch = mock(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("/api/friends/feed/reactions")) {
      sent.push(JSON.parse(String(init?.body)));
      return new Response(null, { status: 204 });
    }
    if (url.includes("/api/friends/feed")) return Response.json({ items });
    return new Response(null, { status: 404 });
  }) as unknown as typeof fetch;
});

afterEach(() => {
  cleanup();
  globalThis.fetch = originalFetch;
});

function renderFeed(url = "/feed") {
  return render(
    <QueryProvider>
      <AuthProvider disableAutoRefresh>
        <MemoryRouter initialEntries={[url]}>
          <FeedPage />
        </MemoryRouter>
      </AuthProvider>
    </QueryProvider>
  );
}

const cards = () => screen.getAllByRole("listitem");

describe("FeedPage", () => {
  test("mostra as atividades em uma lista só, com a nota", async () => {
    items = [entry("a", 1, { checkpointNote: "Passei do chefe." }), entry("b", 50, { action: "PausedGame", durationMinutes: null })];
    renderFeed();

    await screen.findByText("Jogo a");
    expect(cards()).toHaveLength(2);
    expect(screen.getByText(/Passei do chefe/)).toBeInTheDocument();
    expect(screen.getByText("pausou")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2 })).not.toBeInTheDocument();
  });

  test("abre 25 cards por vez", async () => {
    items = Array.from({ length: 30 }, (_, i) => entry(`p${i}`, i + 1));
    renderFeed();

    await screen.findByText("Jogo p0");
    expect(cards()).toHaveLength(25);
    fireEvent.click(screen.getByRole("button", { name: "Ver mais" }));
    expect(cards()).toHaveLength(30);
  });

  test("resume as reações, mostra quem reagiu e envia a escolha", async () => {
    items = [
      entry("a", 1, {
        reactions: [
          { userId: "j", displayName: "João", isViewer: false, key: "gg" },
          { userId: "c", displayName: "Cris", isViewer: false, key: "gg" },
        ],
      }),
    ];
    renderFeed();

    fireEvent.click(await screen.findByRole("button", { name: "2 reações" }));
    expect(screen.getByText("João e Cris")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Reagir" }));
    fireEvent.click(within(screen.getByRole("group", { name: "Reações" })).getByRole("button", { name: "Skill issue" }));

    await waitFor(() => expect(sent).toEqual([{ activityId: "a", action: "LoggedSession", reaction: "skill-issue" }]));
  });

  test("o link do aviso abre até o seu card, onde você só vê quem reagiu", async () => {
    items = Array.from({ length: 30 }, (_, i) => entry(`p${i}`, i + 1));
    items[29] = entry("p29", 30, {
      isViewer: true,
      reactions: [{ userId: "j", displayName: "João", isViewer: false, key: "gg" }],
    });
    renderFeed("/feed?atividade=p29&acao=LoggedSession");

    await screen.findByText("Jogo p29");
    const card = cards()[29]!;
    expect(card).toHaveAttribute("aria-current", "true");
    expect(within(card).getByRole("link", { name: "Você" })).toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: "Reagir" })).not.toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "1 reações" }));
    expect(within(card).getByText("João").closest("button")).toBeDisabled();
  });
});
