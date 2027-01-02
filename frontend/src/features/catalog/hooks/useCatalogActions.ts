import { useState } from "react";
import { useAuth } from "../../../app/AuthContext";
import type { CatalogGameDto, ShelfEntryDto } from "../../../shared/api/types";
import { SHELF_STATUS_LABELS } from "../../../shared/constants/shelfStatus";
import { useAutoDismiss } from "../../../shared/lib/useAutoDismiss";
import { buildShelfLinkTo, type GameDossierAddPayload } from "../lib/dossierHelpers";
import { useRemoveFromBacklog } from "./useRemoveFromBacklog";

export function useCatalogActions(onAddToShelf: (payload: GameDossierAddPayload) => Promise<void>) {
  const { isAuthenticated } = useAuth();
  const removeFromBacklog = useRemoveFromBacklog();
  const [notice, setNotice] = useState<{ text: string; link?: string } | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [recentIds, setRecentIds] = useState<string[]>([]);

  useAutoDismiss(notice, () => setNotice(null));

  const save = async (payload: GameDossierAddPayload) => {
    await onAddToShelf(payload);
    setRecentIds((current) => [...current, payload.game.id]);
    setNotice({
      text: `${payload.game.title} entrou em ${SHELF_STATUS_LABELS[payload.status]}`,
      link: buildShelfLinkTo(payload.game),
    });
  };

  const addToBacklog = async (game: CatalogGameDto) => {
    const payload = { gameId: game.id, game, platform: "", status: "quero-jogar" as const };
    if (!isAuthenticated) return onAddToShelf(payload);
    setSavingId(game.id);
    try {
      await save(payload);
    } catch {
      setNotice({ text: `Não foi possível salvar ${game.title}. Tente de novo.` });
    } finally {
      setSavingId(null);
    }
  };

  const undoBacklog = async (game: CatalogGameDto, entry: ShelfEntryDto) => {
    setSavingId(game.id);
    try {
      await removeFromBacklog(entry);
      setNotice({ text: `${game.title} saiu de Quero Jogar` });
    } catch {
      setNotice({ text: `Não foi possível tirar ${game.title}. Tente de novo.` });
    } finally {
      setSavingId(null);
    }
  };

  return { notice, dismissNotice: () => setNotice(null), savingId, recentIds, save, addToBacklog, undoBacklog };
}
