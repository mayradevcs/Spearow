import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import { deleteCampaignRunRequest } from "../../../shared/api/campaignRunsApi";
import { invalidateShelfQueries } from "../../../shared/api/queryKeys";
import type { ShelfEntryDto } from "../../../shared/api/types";

/** Só desfaz um "Quero Jogar" limpo: com tempo jogado ou campanha antiga, apagar levaria o histórico junto. */
export const canRemoveFromBacklog = (entry: ShelfEntryDto) =>
  entry.status === "quero-jogar" &&
  !entry.totalMinutes &&
  !entry.sessionCount &&
  Boolean(entry.runs?.length) &&
  entry.runs!.every((run) => run.status === "quero-jogar");

export function useRemoveFromBacklog() {
  const { apiClient } = useAuth();
  const queryClient = useQueryClient();
  return async (entry: ShelfEntryDto) => {
    for (const run of entry.runs ?? []) await deleteCampaignRunRequest(apiClient, run.id);
    await invalidateShelfQueries(queryClient);
  };
}
