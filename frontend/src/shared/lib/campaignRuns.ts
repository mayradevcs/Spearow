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
