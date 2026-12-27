import { filterOfficialPlatforms } from "../../../shared/constants/platforms";
import type { ShelfEntryDto } from "../../../shared/api/types";
import {
  abbreviatePlatform,
  formatCampaignHours,
  formatDurationCompact,
  formatShortDatePtBr,
} from "../../../shared/lib/formatters";
import { getEntryTimeToBeatMinutes } from "../lib/shelfClassifiers";

export function getEntryMetaLine(entry: ShelfEntryDto): string | null {
  const developer = entry.developer?.trim() || null;
  const primaryGenre = entry.genres?.[0]?.trim() || null;
  const line = [developer, primaryGenre].filter(Boolean).join(" · ");
  return line || null;
}

export interface TimeColumn {
  name: string;
  value: string;
}

export interface ShelfCardViewModel {
  checkpoint: string | null;
  /** No máximo duas: sem Explorar (ou igual à História), entra a de 100%. */
  estimates: TimeColumn[];
  playedTime: TimeColumn | null;
  slotLabel: string | null;
  lastPlayedLabel: string | null;
  wantToPlayPlatforms: string[];
  isPaused: boolean;
}

export function buildShelfCardViewModel(entry: ShelfEntryDto): ShelfCardViewModel {
  const checkpoint = (entry.lastCheckpointNote ?? entry.lastNote)?.trim() || null;
  const fallbackPlatforms = filterOfficialPlatforms(
    entry.platforms?.length
      ? entry.platforms
      : (entry.officialPlatforms ?? []),
    { includeUniversalExecution: false }
  );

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

  const story = formatCampaignHours(storyMinutes);
  const explorer = formatCampaignHours(explorerMinutes);
  const platinum = formatCampaignHours(entry.completionistMinutes);
  const estimates: TimeColumn[] = [];
  if (story) estimates.push({ name: "História", value: `~${story}` });
  if (explorer && explorer !== story) {
    estimates.push({ name: "Explorar", value: `~${explorer}` });
  } else if (platinum && platinum !== story) {
    estimates.push({ name: "Platina", value: `~${platinum}` });
  }

  const slotCount = entry.noteSlotNumber ?? entry.sessionCount;
  const slotLabel =
    slotCount > 0 ? `SLOT #${String(slotCount).padStart(2, "0")}` : null;

  const playedTime =
    entry.totalMinutes > 0
      ? {
          name: entry.sessionCount === 1 ? "Última sessão" : "Jogadas",
          value: formatDurationCompact(entry.totalMinutes),
        }
      : null;

  return {
    checkpoint,
    estimates,
    playedTime,
    slotLabel,
    lastPlayedLabel:
      slotCount > 0 ? formatShortDatePtBr(entry.noteSlotDate ?? entry.lastSessionDate) : null,
    wantToPlayPlatforms: (fallbackPlatforms.length > 0
      ? fallbackPlatforms
      : [abbreviatePlatform(entry.platform)]
    ).slice(0, 3),
    isPaused: entry.status === "pausados",
  };
}
