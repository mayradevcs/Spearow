import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import { ApiError } from "../../../shared/api/apiClient";
import { invalidateShelfQueries } from "../../../shared/api/queryKeys";
import { useAutoDismiss } from "../../../shared/lib/useAutoDismiss";
import type { ShelfEntryDto, ShelfStatusSlug } from "../../../shared/api/types";
import { updateShelfStatusBatchRequest } from "../api/shelfApi";

interface UseShelfBulkEditParams {
  effectiveShelf: ShelfEntryDto[];
  filteredEntries: ShelfEntryDto[];
  /** Aba visível; a seleção é descartada quando ela muda. */
  viewKey: string;
  onError: (message: string | null) => void;
}

export function useShelfBulkEdit({
  effectiveShelf,
  filteredEntries,
  viewKey,
  onError,
}: UseShelfBulkEditParams) {
  const { apiClient } = useAuth();
  const queryClient = useQueryClient();
  const [isBulkEditing, setIsBulkEditing] = useState(false);
  const [selectedGameIds, setSelectedGameIds] = useState<string[]>([]);
  const [bulkTargetStatus, setBulkTargetStatus] =
    useState<ShelfStatusSlug>("jogando-agora");
  const [isApplyingBulk, setIsApplyingBulk] = useState(false);
  const [confirmedBulk, setConfirmedBulk] = useState<string | null>(null);
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);

  useAutoDismiss(bulkFeedback, () => setBulkFeedback(null));

  useEffect(() => {
    setSelectedGameIds([]);
  }, [viewKey]);

  const toggleBulkMode = () => {
    setIsBulkEditing((prev) => !prev);
    setSelectedGameIds([]);
    setBulkFeedback(null);
  };

  const toggleBulkSelection = (gameId: string) => {
    setSelectedGameIds((prev) =>
      prev.includes(gameId)
        ? prev.filter((id) => id !== gameId)
        : [...prev, gameId]
    );
  };

  const handleBulkSelectAll = () => {
    const visibleIds = filteredEntries.map((e) => e.gameId);
    const allSelected =
      visibleIds.length > 0 &&
      visibleIds.every((id) => selectedGameIds.includes(id));
    setSelectedGameIds(allSelected ? [] : visibleIds);
  };

  const handleApplyBulkStatus = async () => {
    if (selectedGameIds.length === 0) return;
    const losesCompletion =
      bulkTargetStatus !== "finalizados" &&
      effectiveShelf.some(
        (s) =>
          s.status === "finalizados" &&
          (selectedGameIds.includes(s.gameId) || selectedGameIds.includes(s.id))
      );
    const confirmationKey = `${bulkTargetStatus}:${selectedGameIds.join()}`;
    if (losesCompletion && confirmedBulk !== confirmationKey) {
      setConfirmedBulk(confirmationKey);
      setBulkFeedback(
        "Há jogos zerados na seleção: eles perdem ano, nível e XP (as sessões continuam). Aplique de novo para confirmar."
      );
      return;
    }
    setIsApplyingBulk(true);
    setBulkFeedback(null);
    onError(null);
    try {
      const { updatedCount } = await updateShelfStatusBatchRequest(
        apiClient,
        selectedGameIds,
        bulkTargetStatus
      );
      await invalidateShelfQueries(queryClient);
      setBulkFeedback(
        `${updatedCount} ${updatedCount === 1 ? "jogo atualizado" : "jogos atualizados"}.`
      );
      setSelectedGameIds([]);
    } catch (error) {
      onError(
        error instanceof ApiError && error.status === 400
          ? error.message
          : "Não foi possível aplicar o status aos jogos selecionados."
      );
    } finally {
      setIsApplyingBulk(false);
    }
  };

  return {
    isBulkEditing,
    selectedGameIds,
    bulkTargetStatus,
    setBulkTargetStatus,
    isApplyingBulk,
    bulkFeedback,
    setBulkFeedback,
    toggleBulkMode,
    toggleBulkSelection,
    handleBulkSelectAll,
    handleApplyBulkStatus,
  };
}
