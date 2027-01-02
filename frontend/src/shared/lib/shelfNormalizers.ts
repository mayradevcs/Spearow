import {
  filterOfficialPlatforms,
  normalizeRunPlatform,
} from "../constants/platforms";
import {
  fromBackendCompletionTier,
  fromBackendGameStatus,
  normalizeCampaignRun,
  type RawCampaignRun,
} from "./campaignRuns";
import type {
  CompletionTier,
  PlayerProgressionSummary,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../api/types";

export interface RawShelfItem {
  id?: string;
  userGameId?: string;
  gameId: string;
  igdbId?: number;
  title: string;
  slug?: string;
  coverUrl?: string | null;
  bannerUrl?: string | null;
  releaseYear?: number | null;
  firstReleaseDate?: string | null;
  isUnreleased?: boolean;
  genres?: string[] | null;
  platforms?: string[] | null;
  officialPlatforms?: string[] | null;
  themes?: string[] | null;
  gameModes?: string[] | null;
  platform?: string | null;
  playedPlatform?: string | null;
  status: ShelfStatusSlug | number | string;
  percentageReached?: number;
  totalMinutes?: number;
  sessionCount?: number;
  noteSlotNumber?: number;
  noteSlotDate?: string | null;
  lastSessionDate?: string | null;
  lastNote?: string | null;
  lastCheckpointNote?: string | null;
  pauseNoteAt?: string | null;
  noteFromSlot?: boolean;
  timeToBeatHastilyMinutes?: number | null;
  timeToBeatNormallyMinutes?: number | null;
  timeToBeatCompletelyMinutes?: number | null;
  mainStoryMinutes?: number | null;
  explorerMinutes?: number | null;
  completionistMinutes?: number | null;
  durationSource?: string | null;
  summary?: string | null;
  developer?: string | null;
  franchiseSlug?: string | null;
  franchiseName?: string | null;
  updatedAt?: string;
  completionYear?: number | null;
  completion?: ShelfEntryDto["completion"];
  completionTier?: CompletionTier | number | string | null;
  replayCount?: number;
  runNumber?: number;
  isReplay?: boolean;
  runs?: RawCampaignRun[] | null;
  registeredPlatforms?: string[] | null;
}

export type RawShelfResponse = {
  items: RawShelfItem[];
  progression?: PlayerProgressionSummary | null;
};

export function normalizeShelfEntry(raw: RawShelfItem): ShelfEntryDto {
  const status = fromBackendGameStatus(raw.status);
  const runs = (raw.runs ?? []).map(normalizeCampaignRun);
  const replayCount = raw.replayCount ?? Math.max(0, runs.length - 1);
  const completionTier = fromBackendCompletionTier(raw.completionTier);
  const registeredPlatforms =
    raw.registeredPlatforms?.filter(
      (p): p is string => typeof p === "string" && p.trim().length > 0
    ) ?? Array.from(new Set(runs.map((r) => r.platform).filter(Boolean)));
  const lastNote = raw.lastNote ?? raw.lastCheckpointNote ?? null;
  const completionYear =
    raw.completionYear ?? raw.completion?.completionYear ?? null;
  const normalizedPlayedPlatform =
    raw.playedPlatform !== undefined
      ? normalizeRunPlatform(raw.playedPlatform)
      : normalizeRunPlatform(raw.platform) === "Emulador"
        ? "Emulador"
        : null;
  const activePlatform =
    status === "quero-jogar"
      ? ""
      : (normalizedPlayedPlatform ?? normalizeRunPlatform(raw.platform) ?? "PC");
  const officialPlatforms = filterOfficialPlatforms(
    raw.platforms ?? raw.officialPlatforms ?? [],
    { includeUniversalExecution: false }
  );
  const platforms =
    officialPlatforms.length > 0
      ? officialPlatforms
      : activePlatform && activePlatform !== "Emulador" && activePlatform !== "Portátil"
        ? [activePlatform]
        : [];

  return {
    id: raw.id ?? raw.gameId,
    gameId: raw.gameId,
    igdbId: raw.igdbId,
    title: raw.title,
    coverUrl: raw.coverUrl ?? "",
    bannerUrl: raw.bannerUrl,
    releaseYear: raw.releaseYear ?? 0,
    firstReleaseDate: raw.firstReleaseDate ?? null,
    isUnreleased: Boolean(raw.isUnreleased),
    genres: (raw.genres ?? []).filter(
      (g): g is string => typeof g === "string" && g.trim().length > 0
    ),
    platforms,
    officialPlatforms,
    themes: (raw.themes ?? []).filter(
      (t): t is string => typeof t === "string" && t.trim().length > 0
    ),
    gameModes: raw.gameModes ?? [],
    platform: activePlatform,
    playedPlatform: status === "quero-jogar" ? null : normalizedPlayedPlatform,
    status,
    percentageReached:
      raw.percentageReached ?? (status === "finalizados" ? 100 : 0),
    totalMinutes: raw.totalMinutes ?? 0,
    sessionCount: raw.sessionCount ?? 0,
    noteSlotNumber: raw.noteSlotNumber,
    noteSlotDate: raw.noteSlotDate,
    lastSessionDate:
      raw.lastSessionDate ??
      (raw.sessionCount && raw.sessionCount > 0 && raw.updatedAt
        ? raw.updatedAt.slice(0, 10)
        : null),
    updatedAt: raw.updatedAt ?? null,
    lastNote,
    lastCheckpointNote: raw.lastCheckpointNote ?? lastNote,
    pauseNoteAt: raw.pauseNoteAt ?? null,
    noteFromSlot: Boolean(raw.noteFromSlot),
    timeToBeatHastilyMinutes: raw.timeToBeatHastilyMinutes ?? null,
    timeToBeatNormallyMinutes: raw.timeToBeatNormallyMinutes ?? null,
    timeToBeatCompletelyMinutes: raw.timeToBeatCompletelyMinutes ?? null,
    mainStoryMinutes: raw.mainStoryMinutes ?? null,
    explorerMinutes: raw.explorerMinutes ?? null,
    completionistMinutes: raw.completionistMinutes ?? null,
    durationSource: raw.durationSource ?? null,
    summary: raw.summary ?? null,
    developer: raw.developer ?? null,
    franchiseSlug: raw.franchiseSlug ?? null,
    franchiseName: raw.franchiseName ?? null,
    completionYear,
    completion:
      raw.completion ??
      (status === "finalizados"
        ? {
            completed100Percent: completionTier === "Platinum",
            completionYear,
          }
        : null),
    userGameId: raw.userGameId ?? raw.id ?? raw.gameId,
    completionTier,
    runs,
    replayCount,
    registeredPlatforms,
    runNumber: raw.runNumber,
    isReplay: raw.isReplay,
  };
}
