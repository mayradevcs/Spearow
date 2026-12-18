export const CANONICAL_PLATFORMS = [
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
  "Switch 2",
  "Switch",
  "3DS",
  "DS",
  "Mobile",
  "Retrô",
] as const;

export const UNIVERSAL_EXECUTION_PLATFORMS = [
  "PC",
  "Portátil",
  "Emulador",
] as const;

export type CanonicalPlatform = (typeof CANONICAL_PLATFORMS)[number];

const CANONICAL_INDEX = new Map<string, number>(
  CANONICAL_PLATFORMS.map((platform, index) => [platform, index])
);

const PLATFORM_ALIASES: Record<string, CanonicalPlatform> = {
  pc: "PC",
  "pc (microsoft windows)": "PC",
  "portátil": "Portátil",
  portatil: "Portátil",
  emulador: "Emulador",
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
  "switch 2": "Switch 2",
  "nintendo switch 2": "Switch 2",
  switch: "Switch",
  "nintendo switch": "Switch",
  "3ds": "3DS",
  "nintendo 3ds": "3DS",
  "new nintendo 3ds": "3DS",
  ds: "DS",
  "nintendo ds": "DS",
  mobile: "Mobile",
  android: "Mobile",
  ios: "Mobile",
  "retrô": "Retrô",
  retro: "Retrô",
  nes: "Retrô",
  "nintendo entertainment system": "Retrô",
  snes: "Retrô",
  "super nintendo": "Retrô",
  "super nintendo entertainment system": "Retrô",
  n64: "Retrô",
  "nintendo 64": "Retrô",
  gamecube: "Retrô",
  "nintendo gamecube": "Retrô",
  wii: "Retrô",
  gb: "Retrô",
  "game boy": "Retrô",
  gbc: "Retrô",
  "game boy color": "Retrô",
  gba: "Retrô",
  "game boy advance": "Retrô",
  "master system": "Retrô",
  "sega master system": "Retrô",
  "mega drive": "Retrô",
  "sega mega drive/genesis": "Retrô",
  "sega genesis": "Retrô",
  saturn: "Retrô",
  "sega saturn": "Retrô",
  dreamcast: "Retrô",
  arcade: "Retrô",
  "neo geo aes": "Retrô",
};

export function normalizeCanonicalPlatform(
  value?: string | null
): CanonicalPlatform | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  return PLATFORM_ALIASES[trimmed.toLowerCase()] ?? null;
}

export function compareCanonicalPlatforms(a: string, b: string): number {
  const ia = CANONICAL_INDEX.get(a) ?? Number.MAX_SAFE_INTEGER;
  const ib = CANONICAL_INDEX.get(b) ?? Number.MAX_SAFE_INTEGER;
  return ia - ib || a.localeCompare(b, "pt-BR");
}

export function filterCanonicalPlatforms(
  values?: readonly (string | null | undefined)[] | null,
  options: { includeEmulator?: boolean } = {}
): CanonicalPlatform[] {
  if (!values || values.length === 0) return [];
  const { includeEmulator = true } = options;

  const unique = new Set<CanonicalPlatform>();
  for (const raw of values) {
    const normalized = normalizeCanonicalPlatform(raw);
    if (!normalized) continue;
    if (
      !includeEmulator &&
      (normalized === "Emulador" || normalized === "Portátil")
    ) {
      continue;
    }
    unique.add(normalized);
  }

  return Array.from(unique).sort(compareCanonicalPlatforms);
}

export function buildPlatformOptions(
  _officialPlatforms?: string[],
  currentPlatform?: string
): string[] {
  const currentCanonical = normalizeCanonicalPlatform(currentPlatform);
  return filterCanonicalPlatforms([...CANONICAL_PLATFORMS, currentCanonical]);
}

export function buildSelectablePlatforms(
  officialPlatforms?: readonly (string | null | undefined)[] | null
): CanonicalPlatform[] {
  const official = filterCanonicalPlatforms(officialPlatforms, {
    includeEmulator: false,
  });

  if (official.length === 0) {
    return [...CANONICAL_PLATFORMS];
  }

  const officialSet = new Set<CanonicalPlatform>(official);
  const universal = UNIVERSAL_EXECUTION_PLATFORMS.filter(
    (platform) => !officialSet.has(platform)
  );

  return [...official, ...universal];
}
