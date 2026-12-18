import { useEffect, useMemo, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import { Command, Loader2, Search, X } from "lucide-react";
import type { CatalogGameDto, ShelfEntryDto } from "../../../shared/api/types";
import { useDebouncedValue } from "../../../shared/lib/useDebouncedValue";
import {
  MIN_SEARCH_QUERY_LENGTH,
  SEARCH_DEBOUNCE_MS,
  useGameSearchQuery,
} from "../api/gamesApi";
import { CommandPaletteResultItem } from "./CommandPaletteResultItem";

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shelf: ShelfEntryDto[];
  onSelectGame?: (game: CatalogGameDto) => void;
  debounceMs?: number;
}

export function CommandPalette({
  open,
  onOpenChange,
  shelf,
  onSelectGame,
  debounceMs = SEARCH_DEBOUNCE_MS,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const debouncedQuery = useDebouncedValue(query, debounceMs);
  const searchQuery = useGameSearchQuery(debouncedQuery, open);
  const results = searchQuery.data ?? [];

  const shelfLookup = useMemo(() => {
    const gameIds = new Set<string>();
    const igdbIds = new Set<number>();
    for (const entry of shelf) {
      gameIds.add(entry.gameId);
      if (entry.igdbId && entry.igdbId > 0) {
        igdbIds.add(entry.igdbId);
      }
    }
    return { gameIds, igdbIds };
  }, [shelf]);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [debouncedQuery]);

  const handleKeyDownInside = (e: ReactKeyboardEvent) => {
    if (results.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === "Enter" && onSelectGame) {
      const activeGame = results[activeIndex];
      if (activeGame) {
        e.preventDefault();
        onSelectGame(activeGame);
      }
    }
  };

  const isTestEnv =
    import.meta.env.MODE === "test" || import.meta.env.NODE_ENV === "test";

  const portalContent = open ? (
    <Dialog.Portal forceMount>
      <Dialog.Overlay asChild>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm"
        />
      </Dialog.Overlay>

      <Dialog.Content
        asChild
        onOpenAutoFocus={(e) => {
          if (isTestEnv) e.preventDefault();
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: -8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: -8 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          onKeyDown={handleKeyDownInside}
          className="fixed inset-x-4 top-[10vh] z-50 mx-auto max-w-2xl overflow-hidden rounded-xl border border-white/10 bg-[#111622] shadow-2xl focus:outline-none"
        >
          <Dialog.Title className="sr-only">Busca rápida de jogos</Dialog.Title>
          <Dialog.Description className="sr-only">
            Busque jogos para adicionar em Quero Jogar ou registrar uma sessão
            concluída.
          </Dialog.Description>

          <div className="flex items-center gap-3 border-b border-white/[0.08] bg-[#0B0F17] px-4 py-3.5">
            {searchQuery.isFetching ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#38BDF8]" />
            ) : (
              <Search className="h-4 w-4 shrink-0 text-zinc-400" />
            )}

            <input
              type="search"
              autoFocus
              aria-label="Buscar jogos"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar qualquer campanha... (ex: Zelda, Persona 5, Silent Hill)"
              className="flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
            />

            <Dialog.Close
              aria-label="Fechar busca"
              className="rounded-lg border border-white/10 bg-[#161C2B] p-1 text-zinc-400 transition-colors hover:bg-[#1b2234] hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>

          <div className="max-h-[24rem] overflow-y-auto p-2">
            {searchQuery.isError && results.length === 0 ? (
              <div className="px-4 py-10 text-center" role="alert">
                <p className="text-sm font-medium text-red-200">
                  Não foi possível buscar jogos no momento
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Verifique sua conexão e tente novamente.
                </p>
              </div>
            ) : results.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-sm font-medium text-zinc-300">
                  Nenhum jogo encontrado
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Tente buscar por outro título ou gênero.
                </p>
              </div>
            ) : (
              <ul role="listbox" className="space-y-1">
                {results.map((game, index) => {
                  const isOnShelf =
                    shelfLookup.gameIds.has(game.id) ||
                    (game.igdbId > 0 && shelfLookup.igdbIds.has(game.igdbId));
                  return (
                    <CommandPaletteResultItem
                      key={game.id}
                      game={game}
                      isSelected={index === activeIndex}
                      isOnShelf={isOnShelf}
                      onHover={() => setActiveIndex(index)}
                      onSelect={(selected) => onSelectGame?.(selected)}
                    />
                  );
                })}
              </ul>
            )}
          </div>

          <footer className="flex items-center justify-between border-t border-white/[0.08] bg-[#0B0F17]/90 px-4 py-2 text-[11px] text-zinc-500">
            <span>
              {debouncedQuery.trim().length >= MIN_SEARCH_QUERY_LENGTH
                ? "Busca ao vivo • ↑↓ navegar • Esc fechar"
                : `Digite ${MIN_SEARCH_QUERY_LENGTH}+ letras para buscar • Esc fechar`}
            </span>
            <span className="inline-flex items-center gap-1">
              <Command className="h-3 w-3" />
              <span>Ctrl+K / Cmd+K</span>
            </span>
          </footer>
        </motion.div>
      </Dialog.Content>
    </Dialog.Portal>
  ) : null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {isTestEnv ? portalContent : <AnimatePresence>{portalContent}</AnimatePresence>}
    </Dialog.Root>
  );
}
