import { describe, expect, test } from "bun:test";
import { filterAndSortShelfEntries } from "../../src/features/shelf/lib/shelfFilterEngine";
import {
  extractGameTypeGroups,
  extractGenreOptions,
} from "../../src/features/shelf/lib/shelfFilterOptions";
import { DEFAULT_SHELF_FILTERS } from "../../src/features/shelf/lib/shelfFilterTypes";
import type { ShelfEntryDto } from "../../src/shared/api/types";

const sampleEntries: ShelfEntryDto[] = [
  {
    id: "1",
    gameId: "g1",
    title: "Celeste",
    coverUrl: "",
    releaseYear: 2018,
    genres: ["Indie", "Plataforma"],
    platforms: ["Switch", "PC"],
    themes: ["Ação"],
    developer: "Maddy Makes Games",
    platform: "Switch",
    status: "finalizados",
    percentageReached: 100,
    totalMinutes: 420,
    sessionCount: 6,
    lastSessionDate: "2026-12-10",
    lastNote: "Subi a montanha!",
    lastCheckpointNote: "Subi a montanha!",
    timeToBeatNormallyMinutes: 480,
    completionYear: 2026,
    completion: {
      completed100Percent: false,
      completionYear: 2026,
    },
    runs: [],
    replayCount: 0,
  },
  {
    id: "2",
    gameId: "g2",
    title: "Elden Ring",
    coverUrl: "",
    releaseYear: 2022,
    genres: ["RPG", "Aventura"],
    platforms: ["PC", "PS5"],
    themes: ["Fantasia", "Mundo Aberto"],
    developer: "FromSoftware",
    platform: "PC",
    status: "finalizados",
    percentageReached: 100,
    totalMinutes: 5400,
    sessionCount: 40,
    lastSessionDate: "2025-07-02",
    lastNote: "Rei Prístino",
    lastCheckpointNote: "Rei Prístino",
    timeToBeatNormallyMinutes: 5940,
    completionYear: 2025,
    completion: {
      completed100Percent: false,
      completionYear: 2025,
    },
    runs: [],
    replayCount: 0,
  },
  {
    id: "3",
    gameId: "g3",
    title: "Chrono Trigger",
    coverUrl: "",
    releaseYear: 1995,
    genres: ["RPG"],
    platforms: ["DS", "Emulador"],
    themes: ["Fantasia"],
    developer: "Square",
    platform: "Emulador",
    status: "finalizados",
    percentageReached: 100,
    totalMinutes: 1500,
    sessionCount: 12,
    lastSessionDate: null,
    lastNote: null,
    lastCheckpointNote: null,
    timeToBeatNormallyMinutes: 1380,
    completionYear: 2024,
    completion: {
      completed100Percent: false,
      completionYear: 2024,
    },
    runs: [],
    replayCount: 0,
  },
];

describe("shelfFilters", () => {
  test("extrai opções de gênero, estilo de jogo e porte da campanha", () => {
    const genres = extractGenreOptions(sampleEntries);
    expect(genres.map((g) => g.value)).toContain("RPG");
    expect(genres.map((g) => g.value)).toContain("Indie");

    const typeGroups = extractGameTypeGroups(sampleEntries);
    expect(typeGroups.some((g) => g.label === "Porte da campanha")).toBe(true);
    expect(
      typeGroups.find((g) => g.label === "Estilo de jogo")?.options.map((o) => o.value).sort()
    ).toEqual(["style:action-adventure", "style:indie", "style:platform-metroidvania", "style:rpg"]);
    expect(
      extractGameTypeGroups(sampleEntries, false).some((g) => g.label === "Porte da campanha")
    ).toBe(false);
  });

  test("filtra por gênero, porte da campanha e ordenação", () => {
    const shortCampaigns = filterAndSortShelfEntries(sampleEntries, {
      ...DEFAULT_SHELF_FILTERS,
      gameType: "duration:short",
    });
    expect(shortCampaigns.map((e) => e.title)).toEqual(["Celeste"]);

    const longCampaigns = filterAndSortShelfEntries(sampleEntries, {
      ...DEFAULT_SHELF_FILTERS,
      gameType: "duration:long",
    });
    expect(longCampaigns.map((e) => e.title)).toEqual(["Elden Ring"]);

    const byMostPlayed = filterAndSortShelfEntries(sampleEntries, {
      ...DEFAULT_SHELF_FILTERS,
      sortBy: "most-played",
    });
    expect(byMostPlayed.map((e) => e.title)).toEqual([
      "Elden Ring",
      "Chrono Trigger",
      "Celeste",
    ]);

    const byShortest = filterAndSortShelfEntries(sampleEntries, {
      ...DEFAULT_SHELF_FILTERS,
      sortBy: "shortest-ttb",
    });
    expect(byShortest.map((e) => e.title)).toEqual([
      "Celeste",
      "Chrono Trigger",
      "Elden Ring",
    ]);
  });
});
