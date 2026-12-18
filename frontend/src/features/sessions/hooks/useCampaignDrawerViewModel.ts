import { useEffect, useMemo, useState } from "react";
import type {
  CampaignRun,
  GameSessionItemDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import {
  buildDisplayCampaignRuns,
  getAvailableReplayPlatforms,
  getTierDurationLabels,
  type NumberedSaveSlot,
} from "../lib/campaignDrawerHelpers";

interface UseCampaignDrawerViewModelParams {
  entry: ShelfEntryDto | null;
  open: boolean;
  runs: CampaignRun[];
  sessions: GameSessionItemDto[];
  canMutateRuns: boolean;
  hasOnOpenLogSession: boolean;
  hasOnRegisterReplay: boolean;
  hasOnUpdateRun: boolean;
  hasOnChangeStatus: boolean;
}

export function useCampaignDrawerViewModel({
  entry,
  open,
  runs,
  sessions,
  canMutateRuns,
  hasOnOpenLogSession,
  hasOnRegisterReplay,
  hasOnUpdateRun,
  hasOnChangeStatus,
}: UseCampaignDrawerViewModelParams) {
  const [newestFirst, setNewestFirst] = useState(false);
  const [activePanel, setActivePanel] = useState<"none" | "status" | "replay">(
    "none"
  );

  useEffect(() => {
    if (!open) setActivePanel("none");
  }, [open, entry?.gameId]);

  const maxYear = new Date().getFullYear() + 1;

  const startedRuns = useMemo(
    () => runs.filter((r) => r.status !== "quero-jogar"),
    [runs]
  );

  const registeredRunPlatformsSet = useMemo(() => {
    const source =
      startedRuns.length > 0
        ? startedRuns.map((r) => r.platform)
        : entry
          ? [entry.playedPlatform ?? entry.platform]
          : [];
    return new Set(
      source
        .map((p) => p?.trim().toLowerCase())
        .filter((p): p is string => Boolean(p))
    );
  }, [startedRuns, entry]);

  const gameReplayPlatforms = useMemo(
    () => getAvailableReplayPlatforms(entry),
    [entry]
  );

  const numberedSlots = useMemo<NumberedSaveSlot[]>(() => {
    const ordered = [...sessions].sort((a, b) => {
      const cmp = a.playedAt.localeCompare(b.playedAt);
      return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
    });
    return ordered.map((session, idx) => ({
      session,
      slotNumber: idx + 1,
      isFirst: idx === 0,
      isLast: idx === ordered.length - 1,
    }));
  }, [sessions]);

  const displayRuns = useMemo(
    () => buildDisplayCampaignRuns(startedRuns, numberedSlots),
    [startedRuns, numberedSlots]
  );

  const displayedSlots = useMemo(
    () => (newestFirst ? [...numberedSlots].reverse() : numberedSlots),
    [numberedSlots, newestFirst]
  );

  const isUnreleased = Boolean(entry?.isUnreleased);
  const canLogSession =
    !isUnreleased &&
    hasOnOpenLogSession &&
    Boolean(entry) &&
    entry?.status !== "finalizados";
  const hasStartedRun =
    Boolean(entry) &&
    entry?.status !== "quero-jogar" &&
    (runs.length === 0 || startedRuns.length > 0);
  const canStartReplay =
    !isUnreleased && canMutateRuns && hasOnRegisterReplay && hasStartedRun;
  const showChangeStatusButton =
    hasOnChangeStatus && !(startedRuns.length > 0 && canMutateRuns && hasOnUpdateRun);

  const tierDurationLabels = entry
    ? getTierDurationLabels(entry)
    : { MainStory: null, Explorer: null, Platinum: null };
  const completedRunsCount = startedRuns.filter(
    (r) => r.status === "finalizados"
  ).length;

  return {
    newestFirst,
    toggleOrder: () => setNewestFirst((prev) => !prev),
    activePanel,
    setActivePanel,
    togglePanel: (panel: "status" | "replay") =>
      setActivePanel((prev) => (prev === panel ? "none" : panel)),
    maxYear,
    startedRuns,
    displayRuns,
    registeredRunPlatformsSet,
    gameReplayPlatforms,
    slotCount: numberedSlots.length,
    displayedSlots,
    canLogSession,
    canStartReplay,
    showChangeStatusButton,
    tierDurationLabels,
    completedRunsCount,
  };
}
