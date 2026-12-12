import type { ApiClient } from "../../../shared/api/apiClient";
import type {
  CatalogGameDto,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../../shared/api/types";

interface RawShelfItem {
  id?: string;
  gameId: string;
  igdbId?: number;
  title: string;
  slug?: string;
  coverUrl?: string | null;
  releaseYear?: number | null;
  genres?: string[] | null;
  officialPlatforms?: string[] | null;
  platform?: string | null;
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
  summary?: string | null;
  developer?: string | null;
  updatedAt?: string;
  completion?: ShelfEntryDto["completion"];
  logs?: ShelfEntryDto["logs"];
}

const STATUS_TO_BACKEND: Record<ShelfStatusSlug, number> = {
  "quero-jogar": 0,
  "jogando-agora": 1,
  finalizados: 2,
  abandonados: 3,
};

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
    default:
      return "quero-jogar";
  }
}

export function normalizeShelfEntry(raw: RawShelfItem): ShelfEntryDto {
  const status = fromBackendGameStatus(raw.status);
  const lastNote = raw.lastNote ?? raw.lastCheckpointNote ?? null;

  return {
    id: raw.id ?? raw.gameId,
    gameId: raw.gameId,
    igdbId: raw.igdbId,
    title: raw.title,
    coverUrl: raw.coverUrl ?? "",
    releaseYear: raw.releaseYear ?? 0,
    genres: raw.genres ?? [],
    officialPlatforms: raw.officialPlatforms ?? [],
    platform: raw.platform?.trim() || "PC",
    status,
    percentageReached:
      raw.percentageReached ?? (status === "finalizados" ? 100 : 0),
    totalMinutes: raw.totalMinutes ?? 0,
    sessionCount: raw.sessionCount ?? 0,
    lastSessionDate:
      raw.lastSessionDate ?? (raw.updatedAt ? raw.updatedAt.slice(0, 10) : null),
    lastNote,
    lastCheckpointNote: raw.lastCheckpointNote ?? lastNote,
    timeToBeatHastilyMinutes: raw.timeToBeatHastilyMinutes ?? null,
    timeToBeatNormallyMinutes: raw.timeToBeatNormallyMinutes ?? null,
    timeToBeatCompletelyMinutes: raw.timeToBeatCompletelyMinutes ?? null,
    summary: raw.summary ?? null,
    developer: raw.developer ?? null,
    completion: raw.completion ?? null,
    logs: raw.logs ?? [],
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

export async function fetchMyShelf(
  apiClient: ApiClient
): Promise<ShelfEntryDto[]> {
  const items = await apiClient.get<RawShelfItem[]>("/api/shelf");
  return items.map(normalizeShelfEntry);
}

export async function addGameToShelfRequest(
  apiClient: ApiClient,
  game: CatalogGameDto,
  status: Exclude<ShelfStatusSlug, "finalizados"> = "quero-jogar",
  platform?: string
): Promise<ShelfEntryDto> {
  const chosenPlatform =
    platform?.trim() ||
    game.officialPlatforms[0] ||
    game.availableShelfPlatforms[0] ||
    "PC";

  const created = await apiClient.post<RawShelfItem>("/api/shelf", {
    igdbId: game.igdbId,
    title: game.title,
    slug: game.slug?.trim() || slugifyTitle(game.title),
    coverUrl: game.coverUrl?.trim() ? game.coverUrl : null,
    releaseYear: game.releaseYear > 0 ? game.releaseYear : null,
    genres: game.genres.length > 0 ? game.genres : null,
    officialPlatforms:
      game.officialPlatforms.length > 0 ? game.officialPlatforms : null,
    timeToBeatHastilyMinutes: game.timeToBeatHastilyMinutes ?? null,
    timeToBeatNormallyMinutes: game.timeToBeatNormallyMinutes ?? null,
    timeToBeatCompletelyMinutes: game.timeToBeatCompletelyMinutes ?? null,
    summary: game.summary ?? null,
    developer: game.developer ?? null,
    platform: chosenPlatform,
  });

  if (status !== "quero-jogar") {
    await updateShelfStatusRequest(apiClient, created.gameId, status);
    return normalizeShelfEntry({ ...created, status, platform: chosenPlatform });
  }

  return normalizeShelfEntry({ ...created, platform: chosenPlatform });
}

export async function updateShelfStatusRequest(
  apiClient: ApiClient,
  gameId: string,
  status: ShelfStatusSlug
): Promise<void> {
  await apiClient.patch(`/api/shelf/${gameId}/status`, {
    status: STATUS_TO_BACKEND[status],
  });
}
