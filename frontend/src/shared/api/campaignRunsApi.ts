import type { ApiClient } from "./apiClient";
import { MAX_CHECKPOINT_LENGTH } from "../constants/shelfStatus";
import {
  COMPLETION_TIER_TO_BACKEND,
  STATUS_TO_BACKEND,
  fromBackendCompletionTier,
  fromBackendGameStatus,
  normalizeCampaignRun,
  type RawCampaignRun,
} from "../lib/campaignRuns";
import type {
  CampaignRun,
  CompletionTier,
  PlayerProgressionSummary,
  ShelfStatusSlug,
} from "./types";

export interface RawRunMutationResponse {
  userGameId: string;
  gameId: string;
  platform: string;
  status: ShelfStatusSlug | number | string;
  completionTier?: CompletionTier | number | string | null;
  completedYear?: number | null;
  replayCount: number;
  run: RawCampaignRun;
  runs: RawCampaignRun[];
  registeredPlatforms: string[];
  progression?: PlayerProgressionSummary | null;
}

export interface RunMutationResult {
  userGameId: string;
  gameId: string;
  platform: string;
  status: ShelfStatusSlug;
  completionTier: CompletionTier;
  completedYear: number | null;
  replayCount: number;
  run: CampaignRun;
  runs: CampaignRun[];
  registeredPlatforms: string[];
  progression?: PlayerProgressionSummary | null;
}

export interface RawDeleteRunResponse {
  deletedRunId: string;
  userGameId: string;
  gameId: string;
  userGameDeleted: boolean;
  deletedSessionsCount: number;
  platform?: string | null;
  status?: ShelfStatusSlug | number | string | null;
  completionTier?: CompletionTier | number | string | null;
  completedYear?: number | null;
  replayCount: number;
  runs: RawCampaignRun[];
  registeredPlatforms: string[];
  progression: PlayerProgressionSummary;
}

export interface DeleteRunResult {
  deletedRunId: string;
  userGameId: string;
  gameId: string;
  userGameDeleted: boolean;
  deletedSessionsCount: number;
  platform: string | null;
  status: ShelfStatusSlug | null;
  completionTier: CompletionTier | null;
  completedYear: number | null;
  replayCount: number;
  runs: CampaignRun[];
  registeredPlatforms: string[];
  progression: PlayerProgressionSummary;
}

function normalizeRunMutationResponse(
  raw: RawRunMutationResponse
): RunMutationResult {
  return {
    userGameId: raw.userGameId,
    gameId: raw.gameId,
    platform: raw.platform,
    status: fromBackendGameStatus(raw.status),
    completionTier: fromBackendCompletionTier(raw.completionTier),
    completedYear: raw.completedYear ?? null,
    replayCount: raw.replayCount,
    run: normalizeCampaignRun(raw.run),
    runs: (raw.runs ?? []).map(normalizeCampaignRun),
    registeredPlatforms: raw.registeredPlatforms ?? [],
    progression: raw.progression ?? null,
  };
}

export async function updateShelfStatusRequest(
  apiClient: ApiClient,
  gameId: string,
  status: ShelfStatusSlug,
  options?: {
    completionYear?: number | null;
    platform?: string;
    playedPlatform?: string | null;
    checkpointNote?: string | null;
  }
): Promise<void> {
  const trimmedNote =
    options?.checkpointNote?.trim().slice(0, MAX_CHECKPOINT_LENGTH) ?? "";
  const nextPlayedPlatform =
    options?.playedPlatform?.trim() || options?.platform?.trim() || "";
  await apiClient.patch(`/api/shelf/${gameId}/status`, {
    status: STATUS_TO_BACKEND[status],
    completionYear:
      status === "finalizados" ? (options?.completionYear ?? null) : null,
    ...(nextPlayedPlatform
      ? { platform: nextPlayedPlatform, playedPlatform: nextPlayedPlatform }
      : {}),
    ...(trimmedNote.length > 0 ? { checkpointNote: trimmedNote } : {}),
  });
}

export async function registerReplayRequest(
  apiClient: ApiClient,
  userGameId: string,
  payload: {
    platform: string;
    status: "jogando-agora" | "finalizados";
    completionTier?: CompletionTier;
    completedYear?: number | null;
  }
): Promise<RunMutationResult> {
  const response = await apiClient.post<RawRunMutationResponse>(
    `/api/shelf/${userGameId}/replays`,
    {
      platform: payload.platform.trim(),
      status: STATUS_TO_BACKEND[payload.status],
      completionTier:
        payload.status === "finalizados" && payload.completionTier
          ? COMPLETION_TIER_TO_BACKEND[payload.completionTier]
          : undefined,
      completedYear:
        payload.status === "finalizados" ? (payload.completedYear ?? null) : null,
    }
  );
  return normalizeRunMutationResponse(response);
}

export async function updateCampaignRunRequest(
  apiClient: ApiClient,
  runId: string,
  payload: {
    platform?: string;
    status?: ShelfStatusSlug;
    completionTier?: CompletionTier;
    completedYear?: number | null;
    clearCompletedYear?: boolean;
  }
): Promise<RunMutationResult> {
  const shouldClearYear =
    payload.completedYear === null || Boolean(payload.clearCompletedYear);
  const response = await apiClient.patch<RawRunMutationResponse>(
    `/api/runs/${runId}`,
    {
      ...(payload.platform !== undefined
        ? { platform: payload.platform.trim() }
        : {}),
      ...(payload.status !== undefined
        ? { status: STATUS_TO_BACKEND[payload.status] }
        : {}),
      ...(payload.completionTier !== undefined
        ? { completionTier: COMPLETION_TIER_TO_BACKEND[payload.completionTier] }
        : {}),
      ...(payload.completedYear !== undefined
        ? { completedYear: payload.completedYear }
        : {}),
      ...(shouldClearYear ? { clearCompletedYear: true } : {}),
    }
  );
  return normalizeRunMutationResponse(response);
}

export async function deleteCampaignRunRequest(
  apiClient: ApiClient,
  runId: string
): Promise<DeleteRunResult> {
  const raw = await apiClient.delete<RawDeleteRunResponse>(`/api/runs/${runId}`);
  return {
    deletedRunId: raw.deletedRunId,
    userGameId: raw.userGameId,
    gameId: raw.gameId,
    userGameDeleted: Boolean(raw.userGameDeleted),
    deletedSessionsCount: raw.deletedSessionsCount ?? 0,
    platform: raw.platform ?? null,
    status: raw.status != null ? fromBackendGameStatus(raw.status) : null,
    completionTier:
      raw.completionTier != null
        ? fromBackendCompletionTier(raw.completionTier)
        : null,
    completedYear: raw.completedYear ?? null,
    replayCount: raw.replayCount ?? 0,
    runs: (raw.runs ?? []).map(normalizeCampaignRun),
    registeredPlatforms: raw.registeredPlatforms ?? [],
    progression: raw.progression,
  };
}
