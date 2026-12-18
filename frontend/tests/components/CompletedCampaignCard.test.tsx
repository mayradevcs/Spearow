import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test } from "bun:test";
import { CompletedCampaignCard } from "../../src/features/shelf/components/CompletedCampaignCard";
import type { ShelfEntryDto } from "../../src/shared/api/types";

function makeEntry(overrides: Partial<ShelfEntryDto> = {}): ShelfEntryDto {
  return {
    id: "ug-1",
    gameId: "game-1",
    title: "Grand Theft Auto: San Andreas",
    coverUrl: "",
    releaseYear: 2004,
    genres: ["Ação & Combate", "Aventura"],
    platforms: ["PS2", "PC"],
    themes: [],
    gameModes: [],
    platform: "PS2",
    status: "finalizados",
    percentageReached: 100,
    totalMinutes: 1800,
    sessionCount: 10,
    lastSessionDate: "2026-01-10",
    lastNote: "terminei a parte de los santos",
    lastCheckpointNote: "terminei a parte de los santos",
    developer: "Rockstar North",
    completion: {
      completedMainStory: true,
      completed100Percent: false,
      completionYear: 2009,
    },
    logs: [],
    runs: [
      {
        id: "r1",
        platform: "PS2",
        status: "finalizados",
        completionTier: "MainStory",
        completedYear: 2009,
        isReplay: false,
      },
    ],
    replayCount: 0,
    ...overrides,
  };
}

describe("CompletedCampaignCard", () => {
  test("exibe Run #1 mesmo com 1 run zerada e não vaza lastCheckpointNote", () => {
    const entry = makeEntry();
    render(<CompletedCampaignCard entry={entry} />);

    const card = screen.getByTestId("shelf-completed-card-ug-1");
    expect(card).toHaveTextContent("Run #1");
    expect(card).toHaveTextContent("PS2");
    expect(card).toHaveTextContent("2009");
    expect(card).toHaveTextContent("História Principal");
    expect(card).toHaveTextContent("Rockstar North · Ação & Combate");
    expect(card).not.toHaveTextContent("terminei a parte de los santos");
    expect(card).not.toHaveTextContent("1x zerado");
  });

  test("limita a 2 runs visíveis, exibe +N run(s) no histórico → e abre o drawer ao clicar", () => {
    const opened: ShelfEntryDto[] = [];
    const entry = makeEntry({
      id: "ug-gow",
      title: "God of War",
      releaseYear: 2018,
      developer: "Santa Monica Studio",
      runs: [
        {
          id: "r1",
          platform: "PS4",
          status: "finalizados",
          completionTier: "MainStory",
          completedYear: 2018,
          isReplay: false,
        },
        {
          id: "r2",
          platform: "PS5",
          status: "finalizados",
          completionTier: "Platinum",
          completedYear: 2022,
          isReplay: true,
        },
        {
          id: "r3",
          platform: "PC",
          status: "finalizados",
          completionTier: "Explorer",
          completedYear: 2024,
          isReplay: true,
        },
      ],
    });

    render(
      <CompletedCampaignCard
        entry={entry}
        onOpenCampaignDrawer={(selected) => opened.push(selected)}
      />
    );

    const card = screen.getByTestId("shelf-completed-card-ug-gow");
    expect(card).toHaveTextContent("Run #1");
    expect(card).toHaveTextContent("Run #2");
    expect(card).not.toHaveTextContent("Run #3");
    expect(card).toHaveTextContent("3x zerado");

    const moreLink = screen.getByRole("button", {
      name: "+1 run no histórico →",
    });
    fireEvent.click(moreLink);
    expect(opened).toHaveLength(1);
    expect(opened[0]?.id).toBe("ug-gow");

    fireEvent.click(screen.getByRole("button", { name: "Ver detalhes" }));
    expect(opened).toHaveLength(2);
  });

  test("usa plural em +2 runs no histórico → e não renderiza botão Rejogar", () => {
    const entry = makeEntry({
      id: "ug-4runs",
      runs: [
        {
          id: "r1",
          platform: "PS2",
          status: "finalizados",
          completionTier: "MainStory",
          completedYear: 2007,
          isReplay: false,
        },
        {
          id: "r2",
          platform: "PC",
          status: "finalizados",
          completionTier: "Explorer",
          completedYear: 2014,
          isReplay: true,
        },
        {
          id: "r3",
          platform: "PS4",
          status: "finalizados",
          completionTier: "Platinum",
          completedYear: 2018,
          isReplay: true,
        },
        {
          id: "r4",
          platform: "PS5",
          status: "finalizados",
          completionTier: "MainStory",
          completedYear: 2023,
          isReplay: true,
        },
      ],
    });

    render(<CompletedCampaignCard entry={entry} />);

    expect(
      screen.getByRole("button", { name: "+2 runs no histórico →" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Rejogar" })
    ).not.toBeInTheDocument();
  });
});
