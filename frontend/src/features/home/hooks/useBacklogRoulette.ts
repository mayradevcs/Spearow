import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ShelfEntryDto } from "../../../shared/api/types";

export type BacklogDeckTab = "quero-jogar" | "pausados";
export type RaffleStatus = "quero-jogar" | "jogando-agora" | "pausados";

export const MINIMUM_RAFFLE_GAMES = 3;

interface UseBacklogRouletteParams {
  wantToPlay: ShelfEntryDto[];
  playingNow: ShelfEntryDto[];
  paused: ShelfEntryDto[];
  externalSpinTrigger: number;
}

export function useBacklogRoulette({
  wantToPlay,
  playingNow,
  paused,
  externalSpinTrigger,
}: UseBacklogRouletteParams) {
  const [activeTab, setActiveTab] = useState<BacklogDeckTab>("quero-jogar");
  const [selectedRaffleStatuses, setSelectedRaffleStatuses] = useState<
    RaffleStatus[]
  >(["quero-jogar", "jogando-agora", "pausados"]);
  const [isSpinning, setIsSpinning] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState<number | null>(null);
  const [pickedEntry, setPickedEntry] = useState<ShelfEntryDto | null>(null);

  const spinTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastExternalTriggerRef = useRef(externalSpinTrigger);

  const itemsByTab: Record<BacklogDeckTab, ShelfEntryDto[]> = useMemo(
    () => ({ "quero-jogar": wantToPlay, pausados: paused }),
    [wantToPlay, paused]
  );

  const itemsByRaffleStatus: Record<RaffleStatus, ShelfEntryDto[]> = useMemo(
    () => ({
      "quero-jogar": wantToPlay,
      "jogando-agora": playingNow,
      pausados: paused,
    }),
    [wantToPlay, playingNow, paused]
  );

  const rafflePool = useMemo(
    () => selectedRaffleStatuses.flatMap((status) => itemsByRaffleStatus[status]),
    [selectedRaffleStatuses, itemsByRaffleStatus]
  );

  const canRaffle = rafflePool.length >= MINIMUM_RAFFLE_GAMES;
  const missingForRaffle = Math.max(0, MINIMUM_RAFFLE_GAMES - rafflePool.length);

  const currentItems = itemsByTab[activeTab];
  const visibleItems = currentItems.slice(0, 5);

  const clearSpinTimer = useCallback(() => {
    if (spinTimerRef.current !== null) {
      clearTimeout(spinTimerRef.current);
      spinTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearSpinTimer, [clearSpinTimer]);

  const triggerRoulette = useCallback(
    (poolOverride?: ShelfEntryDto[]) => {
      const pool = poolOverride ?? rafflePool;
      if (pool.length < MINIMUM_RAFFLE_GAMES) return;

      clearSpinTimer();
      setIsSpinning(true);
      setPickedEntry(null);

      const visibleCap = Math.min(Math.max(visibleItems.length, 1), 5);
      const totalSteps = 8;
      const finalIndex = Math.floor(Math.random() * pool.length);
      const picked = pool[finalIndex]!;
      let step = 0;

      const runStep = () => {
        if (step < totalSteps) {
          setHighlightIndex(visibleItems.length > 0 ? step % visibleCap : null);
          step += 1;
          spinTimerRef.current = setTimeout(runStep, 65 + step * 14);
        } else {
          const idxInVisible = visibleItems.findIndex((item) => item.id === picked.id);
          setHighlightIndex(idxInVisible >= 0 ? idxInVisible : null);
          setPickedEntry(picked);
          setIsSpinning(false);
        }
      };

      runStep();
    },
    [clearSpinTimer, rafflePool, visibleItems]
  );

  useEffect(() => {
    if (externalSpinTrigger > lastExternalTriggerRef.current) {
      lastExternalTriggerRef.current = externalSpinTrigger;
      triggerRoulette(rafflePool);
    }
  }, [externalSpinTrigger, triggerRoulette, rafflePool]);

  const toggleRaffleStatus = (status: RaffleStatus) => {
    clearSpinTimer();
    setIsSpinning(false);
    setHighlightIndex(null);
    setPickedEntry(null);
    setSelectedRaffleStatuses((prev) => {
      if (prev.includes(status)) {
        return prev.length > 1 ? prev.filter((s) => s !== status) : prev;
      }
      return [...prev, status];
    });
  };

  const selectTab = (tab: BacklogDeckTab) => {
    clearSpinTimer();
    setIsSpinning(false);
    setHighlightIndex(null);
    setPickedEntry(null);
    setActiveTab(tab);
  };

  const clearPicked = () => {
    setPickedEntry(null);
    setHighlightIndex(null);
  };

  return {
    activeTab,
    selectTab,
    selectedRaffleStatuses,
    toggleRaffleStatus,
    rafflePool,
    canRaffle,
    missingForRaffle,
    isSpinning,
    highlightIndex,
    pickedEntry,
    clearPicked,
    currentItems,
    visibleItems,
    triggerRoulette,
  };
}
