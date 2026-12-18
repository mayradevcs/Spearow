import type {
  CatalogGameDto,
  CompletionTier,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../../shared/api/types";
import {
  CANONICAL_PLATFORMS,
  buildSelectablePlatforms,
} from "../../../shared/constants/platforms";
import { formatCampaignHours } from "../../../shared/lib/formatters";

export interface GameDossierAddPayload {
  gameId: string;
  game: CatalogGameDto;
  platform: string;
  status: ShelfStatusSlug;
  completionYear?: number | null;
  completionTier?: CompletionTier;
  checkpointNote?: string | null;
}

/**
 * Deduplica nomes de plataforma preservando a ordem original e ignorando vazios/case.
 */
export function dedupePlatforms(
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
  if (!game) return [...CANONICAL_PLATFORMS];

  const base = buildSelectablePlatforms(
    game.officialPlatforms.length > 0
      ? game.officialPlatforms
      : game.platforms
  );

  return dedupePlatforms(base);
}

export function resolveDossierDurationLabels(game: CatalogGameDto | null) {
  const hasStructuredDurations = Boolean(
    game &&
      (game.mainStoryMinutes != null ||
        game.explorerMinutes != null ||
        game.completionistMinutes != null ||
        Boolean(game.durationSource))
  );

  const mainStoryLabel = game
    ? formatCampaignHours(game.mainStoryMinutes)
    : null;
  const explorerLabel = game
    ? hasStructuredDurations
      ? formatCampaignHours(game.explorerMinutes)
      : formatCampaignHours(game.timeToBeatNormallyMinutes)
    : null;
  const completionistLabel = game
    ? hasStructuredDurations
      ? formatCampaignHours(game.completionistMinutes)
      : formatCampaignHours(game.timeToBeatCompletelyMinutes)
    : null;

  return {
    mainStoryLabel,
    explorerLabel,
    completionistLabel,
    hasAnyDuration: Boolean(
      mainStoryLabel || explorerLabel || completionistLabel
    ),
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
    ? `/estante/${shelfTarget}?game=${encodeURIComponent(shelfLinkGameId)}`
    : `/estante?game=${encodeURIComponent(shelfLinkGameId)}`;
}
