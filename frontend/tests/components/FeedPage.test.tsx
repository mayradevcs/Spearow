import { describe, expect, test } from "bun:test";
import { render, screen } from "@testing-library/react";
import { FeedPage } from "../../src/features/feed";
import type { FeedSessionItemDto } from "../../src/shared/api/types";

const fixedNow = new Date("2026-12-10T12:00:00.000Z");

const sampleSessions: FeedSessionItemDto[] = [
  {
    id: "sess-older",
    playerId: "p2",
    displayName: "Beatriz Costa",
    username: "bia",
    avatarColor: "fuchsia",
    gameId: "g2",
    gameTitle: "Hollow Knight",
    gameCoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co1rgi.jpg",
    platform: "Nintendo Switch",
    durationMinutes: 90,
    checkpointNote: null,
    playedAt: "2026-12-08T12:00:00.000Z", // 2 dias atrás
  },
  {
    id: "sess-newer",
    playerId: "p1",
    displayName: "Mayra Silva",
    username: "mayra",
    avatarColor: "violet",
    gameId: "g1",
    gameTitle: "Elden Ring",
    gameCoverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co4jni.jpg",
    platform: "PC",
    durationMinutes: 120,
    checkpointNote: "Derrotei Morgott em Leyndell e liberei o caminho.",
    playedAt: "2026-12-10T10:00:00.000Z", // 2 horas atrás
  },
];

describe("FeedPage (Feed Público)", () => {
  test("exibe Skeleton Screens durante o carregamento", () => {
    render(<FeedPage isLoading />);

    expect(
      screen.getByRole("status", { name: /Carregando feed de sessões/i })
    ).toBeInTheDocument();
    expect(screen.getAllByTestId("feed-skeleton-card")).toHaveLength(4);
  });

  test("ordena sessões da mais recente para a mais antiga e exibe jogador, jogo, duração, tempo relativo e checkpoint condicional", () => {
    render(<FeedPage sessions={sampleSessions} isLoading={false} now={fixedNow} />);

    const headings = screen.getAllByRole("heading", { level: 2 });
    expect(headings.map((h) => h.textContent)).toEqual([
      "Elden Ring",
      "Hollow Knight",
    ]);

    expect(screen.getByText("@mayra")).toBeInTheDocument();
    expect(screen.getByText("@bia")).toBeInTheDocument();
    expect(screen.getByText("MS")).toBeInTheDocument();
    expect(screen.getByText("BC")).toBeInTheDocument();

    expect(screen.getByAltText("Elden Ring")).toBeInTheDocument();
    expect(screen.getByAltText("Hollow Knight")).toBeInTheDocument();

    expect(screen.getByText("2h")).toBeInTheDocument();
    expect(screen.getByText("1h 30m")).toBeInTheDocument();

    expect(screen.getByText("há 2 horas")).toBeInTheDocument();
    expect(screen.getByText("há 2 dias")).toBeInTheDocument();

    expect(
      screen.getByText("Derrotei Morgott em Leyndell e liberei o caminho.")
    ).toBeInTheDocument();
  });

  test("não renderiza nenhum botão de curtir, comentar ou avaliar", () => {
    render(<FeedPage sessions={sampleSessions} isLoading={false} now={fixedNow} />);

    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(
      screen.queryByText(/curtir|like|comentar|estrelas|nota/i)
    ).not.toBeInTheDocument();
  });
});
