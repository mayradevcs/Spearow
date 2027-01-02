export const PROFILE_PLATFORMS = [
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
] as const;

export type ProfilePlatform = (typeof PROFILE_PLATFORMS)[number];

export const UNIVERSAL_RUN_PLATFORMS = [
  "PC",
  "Emulador",
  "Portátil",
] as const;

const PLATFORM_SORT_ORDER = [
  "PC",
  "Portátil",
  "Emulador",
  "PS5",
  "PS4",
  "PS3",
  "PS2",
  "PS1",
  "PSP",
  "PS Vita",
  "Xbox Series",
  "Xbox One",
  "Xbox 360",
  "Xbox",
  "Switch 2",
  "Switch",
  "3DS",
  "DS",
  "Wii U",
  "Wii",
  "GameCube",
  "N64",
  "SNES",
  "NES",
  "GBA",
  "GBC",
  "GB",
  "Dreamcast",
  "Saturn",
  "Mega Drive",
  "Master System",
  "Game Gear",
  "Atari 2600",
  "Atari 5200",
  "Atari 7800",
  "Atari Lynx",
  "Atari Jaguar",
  "Neo Geo",
  "Arcade",
  "Mobile",
  "Retrô",
] as const;

const PROFILE_PLATFORM_SET = new Set<string>(PROFILE_PLATFORMS);

const PLATFORM_ORDER_INDEX = new Map<string, number>(
  PLATFORM_SORT_ORDER.map((platform, index) => [platform, index])
);

const PLATFORM_ALIASES: Record<string, string> = {
  pc: "PC",
  "pc (microsoft windows)": "PC",
  "portátil": "Portátil",
  portatil: "Portátil",
  emulador: "Emulador",
  emulator: "Emulador",
  ps5: "PS5",
  "playstation 5": "PS5",
  ps4: "PS4",
  "playstation 4": "PS4",
  ps3: "PS3",
  "playstation 3": "PS3",
  ps2: "PS2",
  "playstation 2": "PS2",
  ps1: "PS1",
  playstation: "PS1",
  "playstation 1": "PS1",
  psp: "PSP",
  "playstation portable": "PSP",
  "ps vita": "PS Vita",
  "playstation vita": "PS Vita",
  "xbox series": "Xbox Series",
  "xbox series x|s": "Xbox Series",
  "xbox series x": "Xbox Series",
  "xbox series s": "Xbox Series",
  xsx: "Xbox Series",
  "xbox one": "Xbox One",
  xone: "Xbox One",
  "xbox 360": "Xbox 360",
  x360: "Xbox 360",
  xbox: "Xbox",
  "xbox original": "Xbox",
  "switch 2": "Switch 2",
  "nintendo switch 2": "Switch 2",
  switch: "Switch",
  "nintendo switch": "Switch",
  "3ds": "3DS",
  "nintendo 3ds": "3DS",
  "new nintendo 3ds": "3DS",
  ds: "DS",
  "nintendo ds": "DS",
  "wii u": "Wii U",
  "nintendo wii u": "Wii U",
  wii: "Wii",
  "nintendo wii": "Wii",
  gamecube: "GameCube",
  "nintendo gamecube": "GameCube",
  n64: "N64",
  "nintendo 64": "N64",
  snes: "SNES",
  "super nintendo": "SNES",
  "super nintendo entertainment system": "SNES",
  "super famicom": "SNES",
  nes: "NES",
  "nintendo entertainment system": "NES",
  famicom: "NES",
  gba: "GBA",
  "game boy advance": "GBA",
  gbc: "GBC",
  "game boy color": "GBC",
  gb: "GB",
  "game boy": "GB",
  dreamcast: "Dreamcast",
  "sega dreamcast": "Dreamcast",
  saturn: "Saturn",
  "sega saturn": "Saturn",
  "mega drive": "Mega Drive",
  "sega mega drive/genesis": "Mega Drive",
  "sega genesis": "Mega Drive",
  genesis: "Mega Drive",
  "master system": "Master System",
  "sega master system": "Master System",
  "game gear": "Game Gear",
  "sega game gear": "Game Gear",
  "atari 2600": "Atari 2600",
  atari: "Atari 2600",
  "atari 5200": "Atari 5200",
  "atari 7800": "Atari 7800",
  "atari lynx": "Atari Lynx",
  "atari jaguar": "Atari Jaguar",
  "neo geo": "Neo Geo",
  "neo geo aes": "Neo Geo",
  "neo geo cd": "Neo Geo",
  arcade: "Arcade",
  mobile: "Mobile",
  android: "Mobile",
  ios: "Mobile",
  "retrô": "Retrô",
  retro: "Retrô",
};

export function normalizeProfilePlatform(
  value?: string | null
): ProfilePlatform | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const canonical = PLATFORM_ALIASES[trimmed.toLowerCase()];
  if (!canonical || !PROFILE_PLATFORM_SET.has(canonical)) {
    return null;
  }
  return canonical as ProfilePlatform;
}

export function normalizeRunPlatform(
  value?: string | null,
  options: { preserveUnknown?: boolean } = {}
): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const canonical = PLATFORM_ALIASES[trimmed.toLowerCase()];
  if (canonical) return canonical;
  return options.preserveUnknown ? trimmed : null;
}

export function compareCanonicalPlatforms(a: string, b: string): number {
  const ia = PLATFORM_ORDER_INDEX.get(a) ?? Number.MAX_SAFE_INTEGER;
  const ib = PLATFORM_ORDER_INDEX.get(b) ?? Number.MAX_SAFE_INTEGER;
  return ia - ib || a.localeCompare(b, "pt-BR");
}

export function filterOfficialPlatforms(
  values?: readonly (string | null | undefined)[] | null,
  options: { includeUniversalExecution?: boolean } = {}
): string[] {
  if (!values || values.length === 0) return [];
  const { includeUniversalExecution = false } = options;

  const unique = new Map<string, string>();
  for (const raw of values) {
    const normalized = normalizeRunPlatform(raw);
    if (!normalized) continue;
    if (
      !includeUniversalExecution &&
      (normalized === "Emulador" || normalized === "Portátil")
    ) {
      continue;
    }
    const key = normalized.toLowerCase();
    if (!unique.has(key)) {
      unique.set(key, normalized);
    }
  }

  return Array.from(unique.values()).sort(compareCanonicalPlatforms);
}

export function buildRunPlatformOptions(
  officialPlatforms?: readonly (string | null | undefined)[] | null,
  currentPlatform?: string | null
): string[] {
  const official = filterOfficialPlatforms(officialPlatforms, {
    includeUniversalExecution: false,
  });

  const base: string[] =
    official.length === 0 ? [...PROFILE_PLATFORMS] : [...official];

  const seen = new Set(base.map((p) => p.toLowerCase()));

  for (const universal of UNIVERSAL_RUN_PLATFORMS) {
    const key = universal.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      base.push(universal);
    }
  }

  const current = normalizeRunPlatform(currentPlatform, {
    preserveUnknown: true,
  });
  if (current && !seen.has(current.toLowerCase())) {
    base.push(current);
  }

  return base;
}

export function buildEntryPlatformOptions(
  game?: {
    officialPlatforms?: readonly string[] | null;
    platforms?: readonly string[] | null;
  } | null,
  currentPlatform?: string | null
): string[] {
  return buildRunPlatformOptions(
    game?.officialPlatforms?.length ? game.officialPlatforms : game?.platforms,
    currentPlatform
  );
}
