import { describe, expect, test } from "bun:test";
import { act, renderHook } from "@testing-library/react";
import { useShelfFilters } from "../../src/features/shelf/hooks/useShelfFilters";
import type { ShelfEntryDto } from "../../src/shared/api/types";

const richEntries: ShelfEntryDto[] = [
  {
    id: "e1",
    gameId: "g1",
    title: "Elden Ring",
    coverUrl: "",
    releaseYear: 2022,
    genres: ["RPG", "Aventura"],
    platforms: ["PC", "PS5", "iOS", "Stadia"],
    themes: ["Fantasia", "Mundo Aberto"],
    gameModes: [],
    developer: "FromSoftware",
    platform: "PC",
    status: "jogando-agora",
    percentageReached: 0,
    totalMinutes: 600,
    sessionCount: 5,
    lastSessionDate: "2026-12-10",
    lastNote: "Em Leyndell",
    lastCheckpointNote: "Em Leyndell",
    completion: null,
    logs: [],
    runs: [],
    replayCount: 0,
  },
  {
    id: "e2",
    gameId: "g2",
    title: "Silent Hill 2",
    coverUrl: "",
    releaseYear: 2024,
    genres: ["Aventura", "Puzzle"],
    platforms: ["PS5", "PC", "Android"],
    themes: ["Terror", "Mistério"],
    gameModes: [],
    developer: "Bloober Team",
    platform: "PS5",
    status: "jogando-agora",
    percentageReached: 0,
    totalMinutes: 180,
    sessionCount: 2,
    lastSessionDate: "2026-12-12",
    lastNote: "Hospital",
    lastCheckpointNote: "Hospital",
    completion: null,
    logs: [],
    runs: [],
    replayCount: 0,
  },
  {
    id: "e3",
    gameId: "g3",
    title: "Chrono Trigger",
    coverUrl: "",
    releaseYear: 1995,
    genres: ["RPG"],
    platforms: ["DS", "PC", "Linux"],
    themes: ["Fantasia", "Ficção Científica"],
    gameModes: [],
    developer: "Square",
    platform: "DS",
    status: "jogando-agora",
    percentageReached: 0,
    totalMinutes: 300,
    sessionCount: 4,
    lastSessionDate: "2026-12-01",
    lastNote: "600 AD",
    lastCheckpointNote: "600 AD",
    completion: null,
    logs: [],
    runs: [],
    replayCount: 0,
  },
];

describe("useShelfFilters", () => {
  test("deriva opções dinamicamente apenas dos jogos presentes na estante", () => {
    const { result } = renderHook(() => useShelfFilters(richEntries));

    expect(result.current.options.platforms.map((p) => p.value)).toEqual([
      "PC",
      "PS5",
      "DS",
    ]);
    expect(result.current.options.platforms.map((p) => p.value)).not.toContain(
      "iOS"
    );
    expect(result.current.options.platforms.map((p) => p.value)).not.toContain(
      "Android"
    );
    expect(result.current.options.platforms.map((p) => p.value)).not.toContain(
      "Stadia"
    );
    expect(result.current.options.platforms.map((p) => p.value)).not.toContain(
      "Linux"
    );

    expect(result.current.options.developers.map((d) => d.value)).toEqual(
      expect.arrayContaining(["FromSoftware", "Bloober Team", "Square"])
    );
    expect(result.current.options.themes.map((t) => t.value)).toEqual(
      expect.arrayContaining(["Fantasia", "Terror", "Ficção Científica"])
    );
  });

  test("filtra por título/estúdio e combina Plataforma + Gênero + Tema + Estúdio", () => {
    const { result } = renderHook(() => useShelfFilters(richEntries));

    // Busca por estúdio
    act(() => {
      result.current.setQuery("Bloober");
    });
    expect(result.current.filteredEntries.map((e) => e.title)).toEqual([
      "Silent Hill 2",
    ]);
    expect(result.current.hasActiveFilters).toBe(true);
    expect(result.current.activeFilterCount).toBe(1);

    // Limpar filtros
    act(() => {
      result.current.resetFilters();
    });
    expect(result.current.filteredEntries).toHaveLength(3);
    expect(result.current.hasActiveFilters).toBe(false);

    // Combinação múltipla
    act(() => {
      result.current.setPlatform("PC");
      result.current.setGenre("RPG");
      result.current.setTheme("Fantasia");
      result.current.setDeveloper("FromSoftware");
    });
    expect(result.current.activeFilterCount).toBe(4);
    expect(result.current.filteredEntries.map((e) => e.title)).toEqual([
      "Elden Ring",
    ]);
  });

  test("inclui Emulador (via playedPlatform) e Retrô (via platforms) nas opções e no filtro", () => {
    const entriesWithRetroAndEmu: ShelfEntryDto[] = [
      ...richEntries,
      {
        id: "e4",
        gameId: "g4",
        title: "Super Metroid",
        coverUrl: "",
        releaseYear: 1994,
        genres: ["Aventura", "Plataforma"],
        platforms: ["Retrô"],
        themes: ["Ficção Científica"],
        gameModes: [],
        developer: "Nintendo R&D1",
        platform: "Emulador",
        playedPlatform: "Emulador",
        status: "jogando-agora",
        percentageReached: 0,
        totalMinutes: 180,
        sessionCount: 2,
        lastSessionDate: "2026-12-11",
        lastNote: "Brinstar",
        lastCheckpointNote: "Brinstar",
        completion: null,
        logs: [],
        runs: [],
        replayCount: 0,
      },
    ];

    const { result } = renderHook(() => useShelfFilters(entriesWithRetroAndEmu));

    expect(result.current.options.platforms.map((p) => p.value)).toEqual([
      "PC",
      "Emulador",
      "PS5",
      "DS",
      "Retrô",
    ]);

    act(() => {
      result.current.setPlatform("Emulador");
    });
    expect(result.current.filteredEntries.map((e) => e.title)).toEqual([
      "Super Metroid",
    ]);

    act(() => {
      result.current.setPlatform("Retrô");
    });
    expect(result.current.filteredEntries.map((e) => e.title)).toEqual([
      "Super Metroid",
    ]);
  });
});
