import { useState } from "react";
import type { ShelfEntryDto, ShelfStatusSlug } from "../../../shared/api/types";

interface UseShelfBulkEditParams {
  effectiveShelf: ShelfEntryDto[];
  filteredEntries: ShelfEntryDto[];
  onBulkMoveStatus?: (gameIds: string[], status: ShelfStatusSlug) => Promise<void>;
  onBulkRemoveFromShelf?: (gameIds: string[]) => Promise<void>;
  onConfirmCompletion: (
    entry: ShelfEntryDto,
    payload: { completionYear: number | null; platform: string }
  ) => Promise<void>;
  onCardMoveStatus: (
    entry: ShelfEntryDto,
    nextStatus: ShelfStatusSlug
  ) => Promise<void>;
}

export function useShelfBulkEdit({
  effectiveShelf,
  filteredEntries,
  onBulkMoveStatus,
  onBulkRemoveFromShelf,
  onConfirmCompletion,
  onCardMoveStatus,
}: UseShelfBulkEditParams) {
  const [isBulkEditing, setIsBulkEditing] = useState(false);
  const [selectedGameIds, setSelectedGameIds] = useState<string[]>([]);
  const [bulkTargetStatus, setBulkTargetStatus] =
    useState<ShelfStatusSlug>("jogando-agora");
  const [confirmingBulkRemove, setConfirmingBulkRemove] = useState(false);
  const [isApplyingBulk, setIsApplyingBulk] = useState(false);
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);

  const toggleBulkMode = () => {
    setIsBulkEditing((prev) => !prev);
    setSelectedGameIds([]);
    setConfirmingBulkRemove(false);
    setBulkFeedback(null);
  };

  const toggleBulkSelection = (gameId: string) => {
    setConfirmingBulkRemove(false);
    setSelectedGameIds((prev) =>
      prev.includes(gameId)
        ? prev.filter((id) => id !== gameId)
        : [...prev, gameId]
    );
  };

  const handleBulkSelectAll = () => {
    setConfirmingBulkRemove(false);
    const visibleIds = filteredEntries.map((e) => e.gameId);
    const allSelected =
      visibleIds.length > 0 &&
      visibleIds.every((id) => selectedGameIds.includes(id));
    setSelectedGameIds(allSelected ? [] : visibleIds);
  };

  const handleApplyBulkStatus = async () => {
    if (selectedGameIds.length === 0) return;
    setIsApplyingBulk(true);
    setBulkFeedback(null);
    try {
      if (onBulkMoveStatus) {
        await onBulkMoveStatus(selectedGameIds, bulkTargetStatus);
      } else {
        for (const id of selectedGameIds) {
          const entry = effectiveShelf.find(
            (s) => s.gameId === id || s.id === id
          );
          if (!entry) continue;
          if (bulkTargetStatus === "finalizados") {
            await onConfirmCompletion(entry, {
              completionYear: new Date().getFullYear(),
              platform: entry.playedPlatform ?? entry.platform,
            });
          } else {
            await onCardMoveStatus(entry, bulkTargetStatus);
          }
        }
      }
      setBulkFeedback(
        `${selectedGameIds.length} ${selectedGameIds.length === 1 ? "jogo atualizado" : "jogos atualizados"}.`
      );
      setSelectedGameIds([]);
      setConfirmingBulkRemove(false);
    } finally {
      setIsApplyingBulk(false);
    }
  };

  const handleConfirmBulkRemove = async () => {
    if (selectedGameIds.length === 0 || !onBulkRemoveFromShelf) return;
    setIsApplyingBulk(true);
    setBulkFeedback(null);
    try {
      await onBulkRemoveFromShelf(selectedGameIds);
      setBulkFeedback(
        `${selectedGameIds.length} ${selectedGameIds.length === 1 ? "jogo removido" : "jogos removidos"} da estante.`
      );
      setSelectedGameIds([]);
      setConfirmingBulkRemove(false);
    } finally {
      setIsApplyingBulk(false);
    }
  };

  return {
    isBulkEditing,
    selectedGameIds,
    bulkTargetStatus,
    setBulkTargetStatus,
    confirmingBulkRemove,
    setConfirmingBulkRemove,
    isApplyingBulk,
    bulkFeedback,
    setBulkFeedback,
    toggleBulkMode,
    toggleBulkSelection,
    handleBulkSelectAll,
    handleApplyBulkStatus,
    handleConfirmBulkRemove,
  };
}
