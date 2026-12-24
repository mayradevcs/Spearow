import {
  buildRunPlatformOptions,
  filterOfficialPlatforms,
  normalizeRunPlatform,
} from "../../../shared/constants/platforms";
import { formatUnreleasedTag } from "../../../shared/constants/shelfStatus";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { getEntryCompletionYear } from "../../../shared/lib/campaignRuns";
import {
  abbreviatePlatform,
  formatCampaignHours,
  formatDurationCompact,
  formatShortDatePtBr,
} from "../../../shared/lib/formatters";
import { getEntryTimeToBeatMinutes } from "../lib/shelfClassifiers";

export { buildRunPlatformOptions };
export const abbreviatePlatformFallback = abbreviatePlatform;

export function getEntryMetaLine(entry: ShelfEntryDto): string | null {
  const developer = entry.developer?.trim() || null;
  const primaryGenre = entry.genres?.[0]?.trim() || null;
  const line = [developer, primaryGenre].filter(Boolean).join(" · ");
  return line || null;
}

export interface ShelfCardViewModel {
  entry: ShelfEntryDto;
  checkpoint: string | null;
  metaLine: string | null;
  releaseLabel: string | null;
  estimatedTimesLabel: string | null;
  slotLabel: string | null;
  lastSessionDurationLabel: string | null;
  runCount: number;
  isReplay: boolean;
  completionYear: number | null;
  playedPlatform: string | null;
  displayFallbackPlatforms: string[];
  wantToPlayPlatforms: string[];
  currentPlatformValue: string;
  isPlaying: boolean;
  isPaused: boolean;
  isWantToPlay: boolean;
  isCompleted: boolean;
  lastPlayedLabel: string | null;
}

export function buildShelfCardViewModel(entry: ShelfEntryDto): ShelfCardViewModel {
  const rawCheckpoint = entry.lastCheckpointNote ?? entry.lastNote ?? null;
  const checkpoint =
    rawCheckpoint && rawCheckpoint.trim().length > 0
      ? rawCheckpoint.trim()
      : null;
  const startedRuns = (entry.runs ?? []).filter(
    (r) => r.status !== "quero-jogar"
  );
  const runCount = startedRuns.length;
  const activeRun =
    entry.runs && entry.runs.length > 0
      ? entry.runs[entry.runs.length - 1]
      : undefined;
  const completionYear =
    activeRun?.status === "finalizados" && activeRun.completedYear
      ? activeRun.completedYear
      : getEntryCompletionYear(entry);
  const playedPlatform =
    normalizeRunPlatform(entry.playedPlatform) ??
    (entry.playedPlatform?.trim() || null);
  const fallbackPlatforms = filterOfficialPlatforms(
    entry.platforms?.length
      ? entry.platforms
      : (entry.officialPlatforms ?? []),
    { includeUniversalExecution: false }
  );
  const displayFallbackPlatforms =
    fallbackPlatforms.length > 0
      ? fallbackPlatforms
      : [abbreviatePlatform(entry.platform)];
  const currentPlatformValue =
    playedPlatform ??
    normalizeRunPlatform(entry.platform) ??
    displayFallbackPlatforms[0] ??
    "PC";

  const hasStructuredDurations =
    entry.mainStoryMinutes != null ||
    entry.explorerMinutes != null ||
    entry.completionistMinutes != null ||
    Boolean(entry.durationSource);

  const storyMinutes =
    entry.mainStoryMinutes && entry.mainStoryMinutes > 0
      ? entry.mainStoryMinutes
      : !hasStructuredDurations
        ? entry.timeToBeatHastilyMinutes && entry.timeToBeatHastilyMinutes > 0
          ? entry.timeToBeatHastilyMinutes
          : entry.timeToBeatNormallyMinutes && entry.timeToBeatNormallyMinutes > 0
            ? entry.timeToBeatNormallyMinutes
            : getEntryTimeToBeatMinutes(entry)
        : null;

  const explorerMinutes = hasStructuredDurations
    ? entry.explorerMinutes && entry.explorerMinutes > 0
      ? entry.explorerMinutes
      : null
    : entry.timeToBeatHastilyMinutes &&
        entry.timeToBeatHastilyMinutes > 0 &&
        entry.timeToBeatNormallyMinutes &&
        entry.timeToBeatNormallyMinutes > 0
      ? entry.timeToBeatNormallyMinutes
      : null;

  const formattedStoryHours = formatCampaignHours(storyMinutes);
  const formattedExplorerHours = formatCampaignHours(explorerMinutes);
  const estimatedTimeParts: string[] = [];
  if (formattedStoryHours) {
    estimatedTimeParts.push(`~${formattedStoryHours} História`);
  }
  if (
    formattedExplorerHours &&
    formattedExplorerHours !== formattedStoryHours
  ) {
    estimatedTimeParts.push(`~${formattedExplorerHours} Explorar`);
  }

  const slotCount =
    entry.sessionCount > 0 ? entry.sessionCount : (entry.logs?.length ?? 0);
  const slotLabel =
    slotCount > 0 ? `SLOT #${String(slotCount).padStart(2, "0")}` : null;

  const sortedLogs =
    entry.logs && entry.logs.length > 0
      ? [...entry.logs].sort((a, b) => {
          const dateCmp = a.sessionDate.localeCompare(b.sessionDate);
          return dateCmp !== 0 ? dateCmp : a.id.localeCompare(b.id);
        })
      : [];
  const latestLog =
    sortedLogs.length > 0 ? sortedLogs[sortedLogs.length - 1] : undefined;
  const lastLogMinutes = latestLog?.minutesPlayed ?? null;
  const lastSessionDurationLabel =
    lastLogMinutes && lastLogMinutes > 0
      ? `${formatDurationCompact(lastLogMinutes)} última sessão`
      : entry.totalMinutes > 0
        ? entry.sessionCount === 1
          ? `${formatDurationCompact(entry.totalMinutes)} última sessão`
          : `${formatDurationCompact(entry.totalMinutes)} jogadas`
        : null;

  const releaseLabel = entry.isUnreleased
    ? formatUnreleasedTag(entry.releaseYear, entry.firstReleaseDate)
    : entry.releaseYear > 0
      ? `Lançamento ${entry.releaseYear}`
      : null;

  return {
    entry,
    checkpoint,
    metaLine: getEntryMetaLine(entry),
    releaseLabel,
    estimatedTimesLabel:
      estimatedTimeParts.length > 0 ? estimatedTimeParts.join(" · ") : null,
    slotLabel,
    lastSessionDurationLabel,
    runCount,
    isReplay: Boolean(activeRun?.isReplay) || runCount > 1,
    completionYear,
    playedPlatform,
    displayFallbackPlatforms,
    wantToPlayPlatforms: displayFallbackPlatforms.slice(0, 3),
    currentPlatformValue,
    isPlaying: entry.status === "jogando-agora",
    isPaused: entry.status === "pausados",
    isWantToPlay: entry.status === "quero-jogar",
    isCompleted: entry.status === "finalizados",
    lastPlayedLabel:
      entry.sessionCount > 0 ? formatShortDatePtBr(entry.lastSessionDate) : null,
  };
}
