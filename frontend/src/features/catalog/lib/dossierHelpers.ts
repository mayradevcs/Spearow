import type {
  CatalogGameDto,
  CompletionTier,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../../shared/api/types";
import { buildRunPlatformOptions, buildEntryPlatformOptions } from "../../../shared/constants/platforms";
import { formatCampaignHours, hasStructuredDurations } from "../../../shared/lib/formatters";
import { buildShelfPath, ROUTES } from "../../../app/routes/paths";

export interface GameDossierAddPayload {
  gameId: string;
  game: CatalogGameDto;
  platform: string;
  status: ShelfStatusSlug;
  completionYear?: number | null;
  completionTier?: CompletionTier;
  checkpointNote?: string | null;
}

function dedupePlatforms(
  items: ReadonlyArray<string | null | undefined>
): string[] {
  const seen = new Set<string>();
  const deduped: string[] = [];

  for (const item of items) {
    const trimmed = item?.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(trimmed);
    }
  }

  return deduped;
}

export const isCooperative = (game: CatalogGameDto) => game.gameModes.includes("Cooperativo");

export function collectRegisteredPlatforms(
  game: CatalogGameDto | null,
  shelfEntry?: ShelfEntryDto
): string[] {
  if (!game && !shelfEntry) return [];

  return dedupePlatforms([
    ...(game?.registeredPlatforms ?? []),
    ...(shelfEntry?.registeredPlatforms ?? []),
    ...(shelfEntry?.runs?.map((run) => run.platform) ?? []),
    ...(shelfEntry && (!shelfEntry.runs || shelfEntry.runs.length === 0)
      ? [shelfEntry.playedPlatform ?? shelfEntry.platform]
      : []),
  ]);
}

export function buildQuickPlatformOptions(
  game: CatalogGameDto | null
): string[] {
  if (!game) return buildRunPlatformOptions(null);

  return buildEntryPlatformOptions(game);
}

export function resolveDossierDurationLabels(game: CatalogGameDto | null) {
  const structured = Boolean(game && hasStructuredDurations(game));

  const mainStoryLabel = game
    ? formatCampaignHours(game.mainStoryMinutes)
    : null;
  const explorerLabel = game
    ? structured
      ? formatCampaignHours(game.explorerMinutes)
      : formatCampaignHours(game.timeToBeatNormallyMinutes)
    : null;
  const completionistLabel = game
    ? structured
      ? formatCampaignHours(game.completionistMinutes)
      : formatCampaignHours(game.timeToBeatCompletelyMinutes)
    : null;

  return {
    mainStoryLabel,
    explorerLabel,
    completionistLabel,
  };
}

export function buildShelfLinkTo(
  game: CatalogGameDto | null,
  shelfEntry?: ShelfEntryDto
): string {
  const shelfTarget =
    shelfEntry?.status === "finalizados" ? "zerados" : shelfEntry?.status;
  const shelfLinkGameId = shelfEntry?.gameId ?? game?.id ?? "";
  return shelfTarget
    ? `${buildShelfPath(shelfTarget)}?game=${encodeURIComponent(shelfLinkGameId)}`
    : `${ROUTES.SHELF}?game=${encodeURIComponent(shelfLinkGameId)}`;
}
