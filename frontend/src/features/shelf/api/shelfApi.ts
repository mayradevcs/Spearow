import type { ApiClient } from "../../../shared/api/apiClient";
import {
  filterOfficialPlatforms,
  normalizeRunPlatform,
} from "../../../shared/constants/platforms";
import { MAX_CHECKPOINT_LENGTH } from "../../../shared/constants/shelfStatus";
import {
  COMPLETION_TIER_TO_BACKEND,
  STATUS_TO_BACKEND,
} from "../../../shared/lib/campaignRuns";
import type {
  CatalogGameDto,
  CompletionTier,
  ShelfEntryDto,
  ShelfResponseDto,
  ShelfStatusSlug,
} from "../../../shared/api/types";
import {
  normalizeShelfEntry,
  type RawShelfItem,
  type RawShelfResponse,
} from "../../../shared/lib/shelfNormalizers";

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

/** Muda o status de vários jogos numa única escrita. */
export function updateShelfStatusBatchRequest(
  apiClient: ApiClient,
  gameIds: string[],
  status: ShelfStatusSlug
): Promise<{ updatedCount: number }> {
  return apiClient.post("/api/shelf/status", {
    gameIds,
    status: STATUS_TO_BACKEND[status],
  });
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
  // "Quero Jogar" vai sem plataforma; nos outros estados quem chama tem de informar.
  const chosenPlayedPlatform =
    status === "quero-jogar" ? null : normalizeRunPlatform(platform);
  const chosenPlatform =
    status === "quero-jogar" ? "" : (chosenPlayedPlatform ?? platform?.trim() ?? "");

  const normalizedCompletionYear =
    status === "finalizados" ? (completionYear ?? null) : null;

  const trimmedNote =
    checkpointNote?.trim().slice(0, MAX_CHECKPOINT_LENGTH) ?? "";
  const cleanNote = trimmedNote.length > 0 ? trimmedNote : null;

  const sourcePlatforms = filterOfficialPlatforms(
    game.platforms.length > 0 ? game.platforms : game.officialPlatforms,
    { includeUniversalExecution: false }
  );

  const created = await apiClient.post<RawShelfItem>("/api/shelf", {
    igdbId: game.igdbId,
    title: game.title,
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
    developer: created.developer ?? game.developer ?? null,
    firstReleaseDate: created.firstReleaseDate ?? game.firstReleaseDate ?? null,
    isUnreleased: created.isUnreleased ?? Boolean(game.isUnreleased),
    completionYear: normalizedCompletionYear,
    lastCheckpointNote: created.lastCheckpointNote ?? cleanNote,
  });
}
