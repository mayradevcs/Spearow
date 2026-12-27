import { useRef, useState } from "react";
import { useAuth } from "../../../app/AuthContext";
import type { CatalogGameDto, ShelfEntryDto } from "../../../shared/api/types";
import { toCatalogGame, type GameRef } from "./toCatalogGame";

/** Jogo aberto na janela do catálogo. Fora da estante, busca os detalhes no servidor. */
export function useGameViewer(shelf: ShelfEntryDto[]) {
  const { apiClient } = useAuth();
  const [viewedGame, setViewedGame] = useState<CatalogGameDto | null>(null);

  const pendingRef = useRef<AbortController | null>(null);

  const show = (game: CatalogGameDto | null) => {
    pendingRef.current?.abort();
    pendingRef.current = null;
    setViewedGame(game);
  };

  const viewGame = async (game: GameRef) => {
    const onShelf = shelf.find((e) => e.gameId === game.gameId);
    if (onShelf) return show(toCatalogGame(onShelf));
    pendingRef.current?.abort();
    const controller = new AbortController();
    pendingRef.current = controller;
    try {
      const details = await apiClient.get<CatalogGameDto>(`/api/games/${game.gameId}`, { signal: controller.signal });
      if (!controller.signal.aborted) {
        setViewedGame(toCatalogGame({ ...details, ...game, platforms: details.officialPlatforms, coverUrl: details.coverUrl ?? game.coverUrl }));
      }
    } catch {
      // Sem os detalhes, a janela ainda abre com o que a tela já tem.
      if (!controller.signal.aborted) setViewedGame(toCatalogGame(game));
    }
  };

  return { viewedGame, viewGame, viewCatalogGame: show, closeViewer: () => show(null) };
}
