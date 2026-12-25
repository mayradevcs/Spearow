import { useEffect, useState } from "react";
import type { ShelfEntryDto, ShelfStatusSlug } from "../../../shared/api/types";

interface UseShelfBulkEditParams {
  effectiveShelf: ShelfEntryDto[];
  filteredEntries: ShelfEntryDto[];
  /** Aba visível; a seleção é descartada quando ela muda. */
  viewKey: string;
  onError: (message: string | null) => void;
  onBulkMoveStatus?: (gameIds: string[], status: ShelfStatusSlug) => Promise<void>;
  onBulkRemoveFromShelf?: (gameIds: string[]) => Promise<void>;
  onApplyEntryStatus: (
    entry: ShelfEntryDto,
    status: ShelfStatusSlug
  ) => Promise<void>;
}

export function useShelfBulkEdit({
  effectiveShelf,
  filteredEntries,
  viewKey,
  onError,
  onBulkMoveStatus,
  onBulkRemoveFromShelf,
  onApplyEntryStatus,
}: UseShelfBulkEditParams) {
  const [isBulkEditing, setIsBulkEditing] = useState(false);
  const [selectedGameIds, setSelectedGameIds] = useState<string[]>([]);
  const [bulkTargetStatus, setBulkTargetStatus] =
    useState<ShelfStatusSlug>("jogando-agora");
  const [confirmingBulkRemove, setConfirmingBulkRemove] = useState(false);
  const [isApplyingBulk, setIsApplyingBulk] = useState(false);
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);

  useEffect(() => {
    setSelectedGameIds([]);
    setConfirmingBulkRemove(false);
  }, [viewKey]);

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
    onError(null);
    let updated = 0;
    try {
      if (onBulkMoveStatus) {
        await onBulkMoveStatus(selectedGameIds, bulkTargetStatus);
        updated = selectedGameIds.length;
      } else {
        for (const id of selectedGameIds) {
          const entry = effectiveShelf.find(
            (s) => s.gameId === id || s.id === id
          );
          // Quem já está no destino fica como está (ano e nota preservados).
          if (!entry || entry.status === bulkTargetStatus) continue;
          await onApplyEntryStatus(entry, bulkTargetStatus);
          updated += 1;
        }
      }
      setBulkFeedback(
        `${updated} ${updated === 1 ? "jogo atualizado" : "jogos atualizados"}.`
      );
      setSelectedGameIds([]);
      setConfirmingBulkRemove(false);
    } catch {
      onError(
        `Não foi possível aplicar o status a todos os jogos (${updated} de ${selectedGameIds.length} atualizados).`
      );
    } finally {
      setIsApplyingBulk(false);
    }
  };

  const handleConfirmBulkRemove = async () => {
    if (selectedGameIds.length === 0 || !onBulkRemoveFromShelf) return;
    setIsApplyingBulk(true);
    setBulkFeedback(null);
    onError(null);
    try {
      await onBulkRemoveFromShelf(selectedGameIds);
      setBulkFeedback(
        `${selectedGameIds.length} ${selectedGameIds.length === 1 ? "jogo removido" : "jogos removidos"} da estante.`
      );
      setSelectedGameIds([]);
      setConfirmingBulkRemove(false);
    } catch {
      onError("Não foi possível remover os jogos selecionados.");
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
