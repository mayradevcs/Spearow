import type {
  CampaignRun,
  CompletionTier,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../api/types";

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

export const STATUS_TO_BACKEND: Record<ShelfStatusSlug, number> = {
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

export function resolveCompletedRuns(entry: ShelfEntryDto): CampaignRun[] {
  const runs = entry.runs ?? [];
  const completedRuns = runs.filter((run) => run.status === "finalizados");
  if (completedRuns.length > 0) {
    return completedRuns;
  }

  if (entry.status !== "finalizados") {
    return [];
  }

  return [
    {
      id: entry.id,
      platform: entry.playedPlatform ?? entry.platform,
      status: "finalizados",
      completionTier:
        entry.completionTier ??
        (entry.completion?.completed100Percent ? "Platinum" : "MainStory"),
      completedYear:
        entry.completionYear ?? entry.completion?.completionYear ?? null,
      isReplay: false,
    },
  ];
}

export function getEntryCompletionYear(entry: ShelfEntryDto): number | null {
  return entry.completionYear ?? entry.completion?.completionYear ?? null;
}

export function isReplayEntry(entry: ShelfEntryDto): boolean {
  return entry.replayCount > 0 || (entry.runs?.length ?? 0) > 1;
}

export function isPlatinumEntry(entry: ShelfEntryDto): boolean {
  return (
    entry.completionTier === "Platinum" ||
    Boolean(entry.completion?.completed100Percent) ||
    Boolean(entry.runs?.some((r) => r.completionTier === "Platinum"))
  );
}

export function resolveEstimatedCampaignMinutes(
  entry: ShelfEntryDto
): number | null {
  const candidates = [
    entry.mainStoryMinutes,
    entry.timeToBeatNormallyMinutes,
    entry.timeToBeatHastilyMinutes,
    entry.explorerMinutes,
  ];
  for (const val of candidates) {
    if (val != null && val > 0) return val;
  }
  return null;
}

export type CampaignPaceTierKey = "story" | "explorer" | "completionist";

export interface CampaignPaceTier {
  key: CampaignPaceTierKey;
  label: string;
  targetMinutes: number;
  paceRatio: number;
  isOverMax: boolean;
}

export function resolveCampaignPaceTier(
  entry: ShelfEntryDto
): CampaignPaceTier | null {
  const hasStructuredDurations =
    entry.mainStoryMinutes != null ||
    entry.explorerMinutes != null ||
    entry.completionistMinutes != null ||
    Boolean(entry.durationSource);

  const storyMinutes =
    entry.mainStoryMinutes ??
    (!hasStructuredDurations
      ? (entry.timeToBeatHastilyMinutes ?? entry.timeToBeatNormallyMinutes)
      : null);

  const explorerMinutes = hasStructuredDurations
    ? entry.explorerMinutes
    : entry.timeToBeatHastilyMinutes != null
      ? entry.timeToBeatNormallyMinutes
      : null;

  const completionistMinutes = hasStructuredDurations
    ? entry.completionistMinutes
    : entry.timeToBeatCompletelyMinutes;

  const rawTiers: Array<{
    key: CampaignPaceTierKey;
    label: string;
    minutes: number | null | undefined;
  }> = [
    {
      key: "story",
      label: "Jornada vs. média da história",
      minutes: storyMinutes,
    },
    {
      key: "explorer",
      label: "Jornada vs. média explorador",
      minutes: explorerMinutes,
    },
    {
      key: "completionist",
      label: "Jornada vs. média 100%",
      minutes: completionistMinutes,
    },
  ];

  const tiers: Array<{
    key: CampaignPaceTierKey;
    label: string;
    minutes: number;
  }> = [];

  for (const tier of rawTiers) {
    if (tier.minutes != null && tier.minutes > 0) {
      const prev = tiers[tiers.length - 1];
      if (!prev || tier.minutes > prev.minutes) {
        tiers.push({ key: tier.key, label: tier.label, minutes: tier.minutes });
      }
    }
  }

  if (tiers.length === 0) return null;

  const activeTier = tiers.find((tier) => entry.totalMinutes <= tier.minutes);
  if (activeTier) {
    return {
      key: activeTier.key,
      label: activeTier.label,
      targetMinutes: activeTier.minutes,
      paceRatio: Math.min(
        100,
        Math.round((entry.totalMinutes / activeTier.minutes) * 100)
      ),
      isOverMax: false,
    };
  }

  const highestTier = tiers[tiers.length - 1];
  return {
    key: highestTier.key,
    label: highestTier.label,
    targetMinutes: highestTier.minutes,
    paceRatio: 100,
    isOverMax: true,
  };
}
