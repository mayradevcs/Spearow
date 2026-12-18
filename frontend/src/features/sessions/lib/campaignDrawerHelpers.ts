import type { QueryClient } from "@tanstack/react-query";
import type {
  DeleteRunResult,
  RunMutationResult,
} from "../../../shared/api/campaignRunsApi";
import { QUERY_KEYS } from "../../../shared/api/queryKeys";
import type {
  CampaignRun,
  CompletionTier,
  GameSessionItemDto,
  ShelfEntryDto,
  ShelfResponseDto,
  ShelfStatusSlug,
} from "../../../shared/api/types";
import {
  CANONICAL_PLATFORMS,
  buildSelectablePlatforms,
} from "../../../shared/constants/platforms";
import { getMinCompletionYear } from "../../../shared/lib/completionOptions";
import { formatCampaignHours } from "../../../shared/lib/formatters";

export const COMPLETION_TIER_LABELS: Record<CompletionTier, string> = {
  None: "—",
  MainStory: "História",
  Explorer: "Explorador",
  Platinum: "100%",
};

export const QUICK_DURATION_PRESETS = [
  { label: "30m", minutes: 30 },
  { label: "1h", minutes: 60 },
  { label: "1h30", minutes: 90 },
  { label: "2h", minutes: 120 },
];

export interface ReplayPayload {
  platform: string;
  status: "jogando-agora" | "finalizados";
  completionTier?: CompletionTier;
  completedYear?: number | null;
}

export interface UpdateRunPayload {
  platform?: string;
  status?: ShelfStatusSlug;
  completionTier?: CompletionTier;
  completedYear?: number | null;
}

export type DeleteRunHandlerResult =
  | { userGameDeleted?: boolean; runs?: CampaignRun[] }
  | CampaignRun[]
  | void;

export interface NumberedSaveSlot {
  session: GameSessionItemDto;
  slotNumber: number;
  isFirst: boolean;
  isLast: boolean;
}

export interface DisplayCampaignRun {
  run: CampaignRun;
  runNumber: number;
  slots: NumberedSaveSlot[];
}

function getRunPriority(status: ShelfStatusSlug): number {
  if (status === "jogando-agora") return 0;
  if (status !== "finalizados") return 1;
  return 2;
}

export function buildDisplayCampaignRuns(
  startedRuns: CampaignRun[],
  numberedSlots: NumberedSaveSlot[]
): DisplayCampaignRun[] {
  if (startedRuns.length === 0) return [];

  const chronological = [...startedRuns]
    .map((run, idx) => ({ run, idx }))
    .sort((a, b) => {
      if (a.run.createdAtUtc && b.run.createdAtUtc) {
        const cmp = a.run.createdAtUtc.localeCompare(b.run.createdAtUtc);
        if (cmp !== 0) return cmp;
      }
      return a.idx - b.idx;
    });

  const slotsByRunId = new Map<string, NumberedSaveSlot[]>();
  for (const { run } of chronological) {
    slotsByRunId.set(run.id, []);
  }

  if (chronological.length === 1) {
    slotsByRunId.set(chronological[0]!.run.id, numberedSlots);
  } else {
    const activeIndex = chronological.findIndex(
      ({ run }) => run.status === "jogando-agora"
    );
    const fallbackIndex =
      activeIndex >= 0 ? activeIndex : chronological.length - 1;

    for (const slot of numberedSlots) {
      const slotDate = extractIsoDatePart(slot.session.playedAt);
      let matchedIndex = -1;

      if (slotDate) {
        for (let i = chronological.length - 1; i >= 0; i--) {
          const createdDate = chronological[i]!.run.createdAtUtc
            ? extractIsoDatePart(chronological[i]!.run.createdAtUtc!)
            : "";
          if (createdDate && createdDate <= slotDate) {
            matchedIndex = i;
            break;
          }
        }
      }

      if (matchedIndex === -1) {
        matchedIndex = fallbackIndex;
      } else {
        const matchedRun = chronological[matchedIndex]!.run;
        const matchedCreated = matchedRun.createdAtUtc
          ? extractIsoDatePart(matchedRun.createdAtUtc)
          : "";
        const fallbackCreated = chronological[fallbackIndex]!.run.createdAtUtc
          ? extractIsoDatePart(chronological[fallbackIndex]!.run.createdAtUtc!)
          : "";
        if (
          matchedRun.status === "finalizados" &&
          activeIndex >= 0 &&
          matchedCreated === fallbackCreated
        ) {
          matchedIndex = activeIndex;
        }
      }

      const targetRun = chronological[matchedIndex]!.run;
      slotsByRunId.get(targetRun.id)!.push(slot);
    }
  }

  return chronological
    .map(({ run }, idx) => ({
      run,
      runNumber: idx + 1,
      slots: slotsByRunId.get(run.id) ?? [],
    }))
    .sort((a, b) => {
      const priorityDiff =
        getRunPriority(a.run.status) - getRunPriority(b.run.status);
      if (priorityDiff !== 0) return priorityDiff;
      return b.runNumber - a.runNumber;
    });
}

export function extractIsoDatePart(isoOrDate: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(isoOrDate.trim());
  if (match) return match[1]!;
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 10);
}

export function formatSlotDatePtBr(isoOrDate: string): string {
  const datePart = extractIsoDatePart(isoOrDate);
  if (!datePart) return isoOrDate;
  const [y, m, d] = datePart.split("-");
  return `${d}/${m}/${y}`;
}

export function formatSlotNumber(num: number): string {
  return String(num).padStart(2, "0");
}

export function mapLogsToSessions(entry: ShelfEntryDto): GameSessionItemDto[] {
  return [...entry.logs]
    .sort((a, b) => {
      const dateCmp = a.sessionDate.localeCompare(b.sessionDate);
      return dateCmp !== 0 ? dateCmp : a.id.localeCompare(b.id);
    })
    .map((log) => ({
      id: log.id,
      gameId: entry.gameId,
      durationMinutes: log.minutesPlayed ?? 60,
      playedAt: log.sessionDate,
      checkpointNote: log.note,
    }));
}

export function getAvailableReplayPlatforms(entry: ShelfEntryDto | null): string[] {
  if (!entry) return [...CANONICAL_PLATFORMS];
  const rawOfficial =
    entry.officialPlatforms && entry.officialPlatforms.length > 0
      ? entry.officialPlatforms
      : (entry.platforms ?? []);
  return buildSelectablePlatforms(rawOfficial);
}

export function getTierDurationLabels(
  entry: ShelfEntryDto
): Record<Exclude<CompletionTier, "None">, string | null> {
  const hasStructuredDurations =
    entry.mainStoryMinutes != null ||
    entry.explorerMinutes != null ||
    entry.completionistMinutes != null ||
    Boolean(entry.durationSource);

  return {
    MainStory: formatCampaignHours(
      entry.mainStoryMinutes ??
        (!hasStructuredDurations ? entry.timeToBeatHastilyMinutes : null)
    ),
    Explorer: formatCampaignHours(
      hasStructuredDurations
        ? entry.explorerMinutes
        : entry.timeToBeatNormallyMinutes
    ),
    Platinum: formatCampaignHours(
      hasStructuredDurations
        ? entry.completionistMinutes
        : entry.timeToBeatCompletelyMinutes
    ),
  };
}

export function getErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export function validateRunYear(
  rawYear: string,
  status: ShelfStatusSlug,
  maxYear: number,
  releaseYear?: number | null
): { parsedYear: number | null; error: string | null } {
  const minYear = getMinCompletionYear(releaseYear, maxYear);
  const parsedYear = rawYear.trim() === "" ? null : Number(rawYear);
  if (
    status === "finalizados" &&
    (parsedYear === null ||
      !Number.isInteger(parsedYear) ||
      parsedYear < minYear ||
      parsedYear > maxYear)
  ) {
    return {
      parsedYear: null,
      error: `Informe um ano válido entre ${minYear} e ${maxYear}.`,
    };
  }
  return { parsedYear, error: null };
}

export function patchShelfCacheAfterRunUpdate(
  queryClient: QueryClient,
  res: RunMutationResult
) {
  queryClient.setQueriesData<ShelfResponseDto>(
    { queryKey: QUERY_KEYS.shelf },
    (prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items: prev.items.map((item) =>
          item.gameId === res.gameId || item.userGameId === res.userGameId
            ? {
                ...item,
                platform: res.platform,
                playedPlatform: res.platform,
                status: res.status,
                completionTier: res.completionTier,
                completionYear: res.completedYear,
                replayCount: res.replayCount,
                runs: res.runs,
                registeredPlatforms: res.registeredPlatforms,
              }
            : item
        ),
        progression: res.progression ?? prev.progression,
      };
    }
  );
}

export function patchShelfCacheAfterRunDelete(
  queryClient: QueryClient,
  res: DeleteRunResult
) {
  queryClient.setQueriesData<ShelfResponseDto>(
    { queryKey: QUERY_KEYS.shelf },
    (prev) => {
      if (!prev) return prev;
      if (res.userGameDeleted || res.runs.length === 0) {
        return {
          ...prev,
          items: prev.items.filter(
            (item) =>
              item.gameId !== res.gameId && item.userGameId !== res.userGameId
          ),
          progression: res.progression,
        };
      }
      return {
        ...prev,
        items: prev.items.map((item) =>
          item.gameId === res.gameId || item.userGameId === res.userGameId
            ? {
                ...item,
                platform: res.platform ?? item.platform,
                playedPlatform: res.platform ?? item.playedPlatform,
                status: res.status ?? item.status,
                completionTier: res.completionTier ?? item.completionTier,
                completionYear: res.completedYear,
                replayCount: res.replayCount,
                runs: res.runs,
                registeredPlatforms: res.registeredPlatforms,
              }
            : item
        ),
        progression: res.progression,
      };
    }
  );
}
