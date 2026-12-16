import type { ApiClient } from "../../../shared/api/apiClient";
import {
  filterCanonicalPlatforms,
  normalizeCanonicalPlatform,
} from "../../../shared/constants/platforms";
import type {
  CampaignRun,
  CatalogGameDto,
  CompletionTier,
  PlayerProgressionSummary,
  ShelfEntryDto,
  ShelfResponseDto,
  ShelfStatusSlug,
} from "../../../shared/api/types";

export interface RawCampaignRun {
  id: string;
  platform: string;
  status: ShelfStatusSlug | number | string;
  completionTier?: CompletionTier | number | string | null;
  completedYear?: number | null;
  isReplay?: boolean;
  createdAtUtc?: string;
  completedAtUtc?: string | null;
  totalMinutes?: number | null;
}

interface RawShelfItem {
  id?: string;
  userGameId?: string;
  gameId: string;
  igdbId?: number;
  title: string;
  slug?: string;
  coverUrl?: string | null;
  releaseYear?: number | null;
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
  lastSessionDate?: string | null;
  lastNote?: string | null;
  lastCheckpointNote?: string | null;
  timeToBeatHastilyMinutes?: number | null;
  timeToBeatNormallyMinutes?: number | null;
  timeToBeatCompletelyMinutes?: number | null;
  mainStoryMinutes?: number | null;
  explorerMinutes?: number | null;
  completionistMinutes?: number | null;
  durationSource?: string | null;
  summary?: string | null;
  developer?: string | null;
  updatedAt?: string;
  completionYear?: number | null;
  completion?: ShelfEntryDto["completion"];
  logs?: ShelfEntryDto["logs"];
  completionTier?: CompletionTier | number | string | null;
  replayCount?: number;
  runs?: RawCampaignRun[] | null;
  registeredPlatforms?: string[] | null;
}

const STATUS_TO_BACKEND: Record<ShelfStatusSlug, number> = {
  "quero-jogar": 0,
  "jogando-agora": 1,
  finalizados: 2,
  abandonados: 3,
  pausados: 4,
};

export const COMPLETION_TIER_TO_BACKEND: Record<CompletionTier, number> = {
  None: 0,
  MainStory: 1,
  Explorer: 2,
  Platinum: 3,
};

export function fromBackendCompletionTier(
  tier?: CompletionTier | number | string | null
): CompletionTier {
  switch (tier) {
    case 1:
    case "MainStory":
      return "MainStory";
    case 2:
    case "Explorer":
      return "Explorer";
    case 3:
    case "Platinum":
      return "Platinum";
    case 0:
    case "None":
    default:
      return "None";
  }
}

export function fromBackendGameStatus(
  status: ShelfStatusSlug | number | string
): ShelfStatusSlug {
  switch (status) {
    case 0:
    case "WantToPlay":
    case "quero-jogar":
      return "quero-jogar";
    case 1:
    case "Playing":
    case "jogando-agora":
      return "jogando-agora";
    case 2:
    case "Completed":
    case "finalizados":
      return "finalizados";
    case 3:
    case "Dropped":
    case "abandonados":
      return "abandonados";
    case 4:
    case "Paused":
    case "pausados":
    case "pausado":
      return "pausados";
    default:
      return "quero-jogar";
  }
}

export function normalizeCampaignRun(raw: RawCampaignRun): CampaignRun {
  const status = fromBackendGameStatus(raw.status);
  return {
    id: raw.id,
    platform: raw.platform.trim(),
    status,
    completionTier: fromBackendCompletionTier(raw.completionTier),
    completedYear: raw.completedYear ?? null,
    isReplay: Boolean(raw.isReplay),
    createdAtUtc: raw.createdAtUtc,
    completedAtUtc: raw.completedAtUtc ?? null,
    totalMinutes: raw.totalMinutes ?? 0,
  };
}

export function normalizeShelfEntry(raw: RawShelfItem): ShelfEntryDto {
  const status = fromBackendGameStatus(raw.status);
  const runs = (raw.runs ?? []).map(normalizeCampaignRun);
  const replayCount = raw.replayCount ?? Math.max(0, runs.length - 1);
  const completionTier = fromBackendCompletionTier(raw.completionTier);
  const registeredPlatforms =
    raw.registeredPlatforms?.filter(
      (p): p is string => typeof p === "string" && p.trim().length > 0
    ) ?? Array.from(new Set(runs.map((r) => r.platform)));
  const lastNote = raw.lastNote ?? raw.lastCheckpointNote ?? null;
  const completionYear =
    raw.completionYear ?? raw.completion?.completionYear ?? null;
  const normalizedPlayedPlatform =
    raw.playedPlatform !== undefined
      ? normalizeCanonicalPlatform(raw.playedPlatform)
      : normalizeCanonicalPlatform(raw.platform) === "Emulador"
        ? "Emulador"
        : null;
  const activePlatform =
    normalizedPlayedPlatform ?? normalizeCanonicalPlatform(raw.platform) ?? "PC";
  const officialPlatforms = filterCanonicalPlatforms(
    raw.platforms ?? raw.officialPlatforms ?? [],
    { includeEmulator: false }
  );
  const platforms =
    officialPlatforms.length > 0
      ? officialPlatforms
      : activePlatform !== "Emulador"
        ? [activePlatform]
        : [];

  return {
    id: raw.id ?? raw.gameId,
    gameId: raw.gameId,
    igdbId: raw.igdbId,
    title: raw.title,
    coverUrl: raw.coverUrl ?? "",
    releaseYear: raw.releaseYear ?? 0,
    genres: (raw.genres ?? []).filter(
      (g): g is string => typeof g === "string" && g.trim().length > 0
    ),
    platforms,
    officialPlatforms,
    themes: (raw.themes ?? []).filter(
      (t): t is string => typeof t === "string" && t.trim().length > 0
    ),
    gameModes: [],
    platform: activePlatform,
    playedPlatform: normalizedPlayedPlatform,
    status,
    percentageReached:
      raw.percentageReached ?? (status === "finalizados" ? 100 : 0),
    totalMinutes: raw.totalMinutes ?? 0,
    sessionCount: raw.sessionCount ?? 0,
    lastSessionDate:
      raw.lastSessionDate ??
      (raw.sessionCount && raw.sessionCount > 0 && raw.updatedAt
        ? raw.updatedAt.slice(0, 10)
        : null),
    lastNote,
    lastCheckpointNote: raw.lastCheckpointNote ?? lastNote,
    timeToBeatHastilyMinutes: raw.timeToBeatHastilyMinutes ?? null,
    timeToBeatNormallyMinutes: raw.timeToBeatNormallyMinutes ?? null,
    timeToBeatCompletelyMinutes: raw.timeToBeatCompletelyMinutes ?? null,
    mainStoryMinutes: raw.mainStoryMinutes ?? null,
    explorerMinutes: raw.explorerMinutes ?? null,
    completionistMinutes: raw.completionistMinutes ?? null,
    durationSource: raw.durationSource ?? null,
    summary: raw.summary ?? null,
    developer: raw.developer ?? null,
    completionYear,
    completion:
      raw.completion ??
      (status === "finalizados"
        ? {
            completedMainStory: true,
            completed100Percent: completionTier === "Platinum",
            completionYear,
          }
        : null),
    logs: raw.logs ?? [],
    userGameId: raw.userGameId ?? raw.id ?? raw.gameId,
    completionTier,
    runs,
    replayCount,
    registeredPlatforms,
  };
}

function slugifyTitle(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "game";
}

type RawShelfResponse =
  | RawShelfItem[]
  | {
      items?: RawShelfItem[];
      progression?: PlayerProgressionSummary | null;
    };

export async function fetchMyShelfWithProgression(
  apiClient: ApiClient
): Promise<ShelfResponseDto> {
  const data = await apiClient.get<RawShelfResponse>("/api/shelf");
  if (Array.isArray(data)) {
    return {
      items: data.map(normalizeShelfEntry),
      progression: null,
    };
  }
  return {
    items: (data.items ?? []).map(normalizeShelfEntry),
    progression: data.progression ?? null,
  };
}

export async function fetchMyShelf(
  apiClient: ApiClient
): Promise<ShelfEntryDto[]> {
  const response = await fetchMyShelfWithProgression(apiClient);
  return response.items;
}

export async function addGameToShelfRequest(
  apiClient: ApiClient,
  game: CatalogGameDto,
  status: ShelfStatusSlug = "quero-jogar",
  platform?: string,
  completionYear?: number | null,
  checkpointNote?: string | null,
  completionTier?: CompletionTier
): Promise<ShelfEntryDto> {
  const chosenPlayedPlatform = normalizeCanonicalPlatform(platform);
  const chosenPlatform =
    chosenPlayedPlatform ??
    normalizeCanonicalPlatform(game.officialPlatforms[0]) ??
    normalizeCanonicalPlatform(game.availableShelfPlatforms[0]) ??
    "PC";

  const normalizedCompletionYear =
    status === "finalizados" ? (completionYear ?? null) : null;

  const trimmedNote = checkpointNote?.trim().slice(0, 140) ?? "";
  const cleanNote = trimmedNote.length > 0 ? trimmedNote : null;

  const sourcePlatforms = filterCanonicalPlatforms(
    game.platforms.length > 0 ? game.platforms : game.officialPlatforms,
    { includeEmulator: false }
  );

  const created = await apiClient.post<RawShelfItem>("/api/shelf", {
    igdbId: game.igdbId,
    title: game.title,
    slug: game.slug?.trim() || slugifyTitle(game.title),
    coverUrl: game.coverUrl?.trim() ? game.coverUrl : null,
    releaseYear: game.releaseYear > 0 ? game.releaseYear : null,
    genres: game.genres.length > 0 ? game.genres : null,
    officialPlatforms: sourcePlatforms.length > 0 ? sourcePlatforms : null,
    platforms: sourcePlatforms.length > 0 ? sourcePlatforms : null,
    themes: game.themes.length > 0 ? game.themes : null,
    timeToBeatHastilyMinutes: game.timeToBeatHastilyMinutes ?? null,
    timeToBeatNormallyMinutes: game.timeToBeatNormallyMinutes ?? null,
    timeToBeatCompletelyMinutes: game.timeToBeatCompletelyMinutes ?? null,
    summary: game.summary ?? null,
    developer: game.developer ?? null,
    platform: chosenPlatform,
    ...(chosenPlayedPlatform ? { playedPlatform: chosenPlayedPlatform } : {}),
    status: STATUS_TO_BACKEND[status],
    completionYear: normalizedCompletionYear,
    completedYear: normalizedCompletionYear,
    ...(status === "finalizados" && completionTier
      ? { completionTier: COMPLETION_TIER_TO_BACKEND[completionTier] }
      : {}),
    ...(cleanNote ? { checkpointNote: cleanNote } : {}),
  });

  return normalizeShelfEntry({
    ...created,
    status,
    platform: chosenPlatform,
    playedPlatform: created.playedPlatform ?? chosenPlayedPlatform ?? null,
    platforms: created.platforms ?? sourcePlatforms,
    officialPlatforms: created.officialPlatforms ?? sourcePlatforms,
    genres: created.genres ?? game.genres,
    themes: created.themes ?? game.themes,
    gameModes: [],
    developer: created.developer ?? game.developer ?? null,
    completionYear: normalizedCompletionYear,
    lastCheckpointNote: created.lastCheckpointNote ?? cleanNote,
  });
}

export async function updateShelfStatusRequest(
  apiClient: ApiClient,
  gameId: string,
  status: ShelfStatusSlug,
  options?: {
    completionYear?: number | null;
    platform?: string;
    playedPlatform?: string | null;
    checkpointNote?: string | null;
  }
): Promise<void> {
  const trimmedNote = options?.checkpointNote?.trim().slice(0, 140) ?? "";
  const nextPlayedPlatform =
    options?.playedPlatform?.trim() || options?.platform?.trim() || "";
  await apiClient.patch(`/api/shelf/${gameId}/status`, {
    status: STATUS_TO_BACKEND[status],
    completionYear:
      status === "finalizados" ? (options?.completionYear ?? null) : null,
    ...(nextPlayedPlatform
      ? { platform: nextPlayedPlatform, playedPlatform: nextPlayedPlatform }
      : {}),
    ...(trimmedNote.length > 0 ? { checkpointNote: trimmedNote } : {}),
  });
}

export interface RawRunMutationResponse {
  userGameId: string;
  gameId: string;
  platform: string;
  status: ShelfStatusSlug | number | string;
  completionTier?: CompletionTier | number | string | null;
  completedYear?: number | null;
  replayCount: number;
  run: RawCampaignRun;
  runs: RawCampaignRun[];
  registeredPlatforms: string[];
}

export interface RunMutationResult {
  userGameId: string;
  gameId: string;
  platform: string;
  status: ShelfStatusSlug;
  completionTier: CompletionTier;
  completedYear: number | null;
  replayCount: number;
  run: CampaignRun;
  runs: CampaignRun[];
  registeredPlatforms: string[];
}

function normalizeRunMutationResponse(
  raw: RawRunMutationResponse
): RunMutationResult {
  return {
    userGameId: raw.userGameId,
    gameId: raw.gameId,
    platform: raw.platform,
    status: fromBackendGameStatus(raw.status),
    completionTier: fromBackendCompletionTier(raw.completionTier),
    completedYear: raw.completedYear ?? null,
    replayCount: raw.replayCount,
    run: normalizeCampaignRun(raw.run),
    runs: (raw.runs ?? []).map(normalizeCampaignRun),
    registeredPlatforms: raw.registeredPlatforms ?? [],
  };
}

export async function registerReplayRequest(
  apiClient: ApiClient,
  userGameId: string,
  payload: {
    platform: string;
    status: "jogando-agora" | "finalizados";
    completionTier?: CompletionTier;
    completedYear?: number | null;
  }
): Promise<RunMutationResult> {
  const response = await apiClient.post<RawRunMutationResponse>(
    `/api/shelf/${userGameId}/replays`,
    {
      platform: payload.platform.trim(),
      status: STATUS_TO_BACKEND[payload.status],
      completionTier:
        payload.status === "finalizados" && payload.completionTier
          ? COMPLETION_TIER_TO_BACKEND[payload.completionTier]
          : undefined,
      completedYear:
        payload.status === "finalizados" ? (payload.completedYear ?? null) : null,
    }
  );
  return normalizeRunMutationResponse(response);
}

export async function updateCampaignRunRequest(
  apiClient: ApiClient,
  userGameId: string,
  runId: string,
  payload: {
    status?: ShelfStatusSlug;
    completionTier?: CompletionTier;
    completedYear?: number | null;
  }
): Promise<RunMutationResult> {
  const response = await apiClient.patch<RawRunMutationResponse>(
    `/api/shelf/${userGameId}/runs/${runId}`,
    {
      ...(payload.status !== undefined
        ? { status: STATUS_TO_BACKEND[payload.status] }
        : {}),
      ...(payload.completionTier !== undefined
        ? { completionTier: COMPLETION_TIER_TO_BACKEND[payload.completionTier] }
        : {}),
      ...(payload.completedYear !== undefined
        ? { completedYear: payload.completedYear }
        : {}),
    }
  );
  return normalizeRunMutationResponse(response);
}

export async function bulkManageShelfRequest(
  apiClient: ApiClient,
  payload: {
    gameIds: string[];
    action: "move-status" | "remove";
    status?: ShelfStatusSlug;
  }
): Promise<{ affectedCount: number }> {
  return apiClient.post<{ affectedCount: number }>("/api/shelf/bulk", {
    gameIds: payload.gameIds,
    action: payload.action,
    ...(payload.status ? { status: STATUS_TO_BACKEND[payload.status] } : {}),
  });
}
