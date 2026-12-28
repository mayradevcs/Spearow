import type { CampaignRun } from "../api/types";

const ano = (run: CampaignRun) => (run.completionTier === "None" && run.status !== "finalizados" ? Infinity : (run.completedYear ?? 0));

export const porAno = (a: CampaignRun, b: CampaignRun) =>
  (ano(a) === ano(b) ? 0 : ano(a) - ano(b)) || (a.createdAtUtc ?? "").localeCompare(b.createdAtUtc ?? "");
