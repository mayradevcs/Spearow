import { describe, expect, test } from "bun:test";
import {
  buildRunPlatformOptions,
  filterOfficialPlatforms,
  normalizeProfilePlatform,
  normalizeRunPlatform,
  PROFILE_PLATFORMS,
} from "../../src/shared/constants/platforms";

describe("platforms (Perfil vs. Run)", () => {
  test("PROFILE_PLATFORMS mantém a lista oficial enxuta sem PS1 e com PS2 + Xbox moderno", () => {
    expect(PROFILE_PLATFORMS).toEqual([
      "PC",
      "PS5",
      "PS4",
      "PS3",
      "PS2",
      "PSP",
      "PS Vita",
      "Xbox Series",
      "Xbox One",
      "Xbox 360",
      "Switch 2",
      "Switch",
      "3DS",
      "DS",
      "Mobile",
      "Portátil",
      "Emulador",
      "Retrô",
    ]);

    expect(PROFILE_PLATFORMS).not.toContain("PS1");
    expect(normalizeProfilePlatform("PS1")).toBeNull();
    expect(normalizeProfilePlatform("Xbox Series X|S")).toBe("Xbox Series");
    expect(normalizeProfilePlatform("Xbox One")).toBe("Xbox One");
    expect(normalizeProfilePlatform("Xbox 360")).toBe("Xbox 360");
    expect(normalizeProfilePlatform("PS2")).toBe("PS2");
    expect(normalizeProfilePlatform("Retrô")).toBe("Retrô");
  });

  test("buildRunPlatformOptions preserva plataformas da IGDB (incluindo clássicas) e garante PC, Emulador e Portátil sempre disponíveis", () => {
    const retroGameOptions = buildRunPlatformOptions([
      "PlayStation",
      "Super Nintendo",
      "Nintendo 64",
      "Atari",
    ]);

    expect(retroGameOptions).toEqual([
      "PS1",
      "N64",
      "SNES",
      "Atari 2600",
      "PC",
      "Emulador",
      "Portátil",
    ]);

    // Não duplica PC quando o jogo já vem com PC da IGDB
    const pcAndConsoleOptions = buildRunPlatformOptions(["PC", "PS5"]);
    expect(pcAndConsoleOptions).toEqual(["PC", "PS5", "Emulador", "Portátil"]);
    expect(pcAndConsoleOptions.filter((p) => p === "PC")).toHaveLength(1);

    // Preserva plataforma legada/customizada em edição de run antiga
    const withLegacyCurrent = buildRunPlatformOptions(["PC", "PS5"], "Retrô");
    expect(withLegacyCurrent).toContain("Retrô");
  });

  test("normalizeRunPlatform e filterOfficialPlatforms preservam clássicos e não colapsam para Retrô", () => {
    expect(normalizeRunPlatform("PlayStation")).toBe("PS1");
    expect(normalizeRunPlatform("Super Nintendo")).toBe("SNES");
    expect(normalizeRunPlatform("Xbox Series X|S")).toBe("Xbox Series");
    expect(normalizeRunPlatform("Retrô")).toBe("Retrô");

    expect(
      filterOfficialPlatforms(["PC", "PlayStation", "Super Nintendo", "Emulador", "Portátil"])
    ).toEqual(["PC", "PS1", "SNES"]);
  });
});
