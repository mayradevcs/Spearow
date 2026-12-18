import { describe, expect, test } from "bun:test";
import type { ShelfEntryDto } from "../../src/shared/api/types";
import { resolveCampaignPaceTier } from "../../src/shared/lib/campaignRuns";

function makeEntry(overrides: Partial<ShelfEntryDto> = {}): ShelfEntryDto {
  return {
    id: "entry-1",
    gameId: "game-1",
    title: "Elden Ring",
    coverUrl: "",
    releaseYear: 2022,
    genres: ["RPG"],
    platforms: ["PC"],
    themes: [],
    gameModes: [],
    platform: "PC",
    status: "jogando-agora",
    percentageReached: 0,
    totalMinutes: 0,
    sessionCount: 0,
    lastSessionDate: null,
    lastNote: null,
    mainStoryMinutes: 2880, // 48h
    explorerMinutes: 4500, // 75h
    completionistMinutes: 6600, // 110h
    durationSource: "CuratedSeed",
    completion: null,
    logs: [],
    runs: [],
    replayCount: 0,
    ...overrides,
  };
}

describe("resolveCampaignPaceTier", () => {
  test("usa média da história enquanto totalMinutes <= mainStoryMinutes", () => {
    const result = resolveCampaignPaceTier(makeEntry({ totalMinutes: 1440 }));
    expect(result).toEqual({
      key: "story",
      label: "Jornada vs. média da história",
      targetMinutes: 2880,
      paceRatio: 50,
      isOverMax: false,
    });
  });

  test("troca para explorador ao ultrapassar mainStoryMinutes", () => {
    const result = resolveCampaignPaceTier(makeEntry({ totalMinutes: 3900 }));
    expect(result).toEqual({
      key: "explorer",
      label: "Jornada vs. média explorador",
      targetMinutes: 4500,
      paceRatio: 87,
      isOverMax: false,
    });
  });

  test("troca para 100% ao ultrapassar explorerMinutes", () => {
    const result = resolveCampaignPaceTier(makeEntry({ totalMinutes: 5400 }));
    expect(result).toEqual({
      key: "completionist",
      label: "Jornada vs. média 100%",
      targetMinutes: 6600,
      paceRatio: 82,
      isOverMax: false,
    });
  });

  test("marca isOverMax com 100% em relação ao maior registro quando passa de todas as faixas", () => {
    const result = resolveCampaignPaceTier(makeEntry({ totalMinutes: 7200 }));
    expect(result).toEqual({
      key: "completionist",
      label: "Jornada vs. média 100%",
      targetMinutes: 6600,
      paceRatio: 100,
      isOverMax: true,
    });
  });

  test("usa maior faixa disponível quando o jogo só tem história principal", () => {
    const result = resolveCampaignPaceTier(
      makeEntry({
        totalMinutes: 3600,
        mainStoryMinutes: 2880,
        explorerMinutes: null,
        completionistMinutes: null,
      })
    );
    expect(result).toEqual({
      key: "story",
      label: "Jornada vs. média da história",
      targetMinutes: 2880,
      paceRatio: 100,
      isOverMax: true,
    });
  });

  test("retorna null quando não há nenhuma estimativa cadastrada", () => {
    const result = resolveCampaignPaceTier(
      makeEntry({
        mainStoryMinutes: null,
        explorerMinutes: null,
        completionistMinutes: null,
        durationSource: null,
      })
    );
    expect(result).toBeNull();
  });
});
