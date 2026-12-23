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
import { slugifyText } from "../../../shared/lib/formatters";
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

export async function addGameToShelfRequest(
  apiClient: ApiClient,
  game: CatalogGameDto,
  status: ShelfStatusSlug = "quero-jogar",
  platform?: string,
  completionYear?: number | null,
  checkpointNote?: string | null,
  completionTier?: CompletionTier
): Promise<ShelfEntryDto> {
  const chosenPlayedPlatform = normalizeRunPlatform(platform);
  const chosenPlatform =
    chosenPlayedPlatform ??
    normalizeRunPlatform(game.officialPlatforms[0]) ??
    normalizeRunPlatform(game.availableShelfPlatforms[0]) ??
    "PC";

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
    slug: game.slug?.trim() || slugifyText(game.title),
    coverUrl: game.coverUrl?.trim() ? game.coverUrl : null,
    releaseYear: game.releaseYear > 0 ? game.releaseYear : null,
    firstReleaseDate: game.firstReleaseDate ?? null,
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
    gameModes: created.gameModes ?? game.gameModes ?? [],
    developer: created.developer ?? game.developer ?? null,
    firstReleaseDate: created.firstReleaseDate ?? game.firstReleaseDate ?? null,
    isUnreleased: created.isUnreleased ?? Boolean(game.isUnreleased),
    completionYear: normalizedCompletionYear,
    lastCheckpointNote: created.lastCheckpointNote ?? cleanNote,
  });
}
