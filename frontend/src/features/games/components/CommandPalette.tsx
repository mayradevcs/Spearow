import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import { Check, Clock, Command, Loader2, Plus, Search, X } from "lucide-react";
import type { CatalogGameDto, ShelfEntryDto } from "../../../shared/api/types";
import { useDebouncedValue } from "../../../shared/lib/useDebouncedValue";
import { useGameSearchQuery } from "../api/gamesApi";

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shelf: ShelfEntryDto[];
  onAddToWantToPlay: (game: CatalogGameDto) => Promise<void> | void;
  onOpenLogSession: (game: CatalogGameDto) => void;
  debounceMs?: number;
}

export function CommandPalette({
  open,
  onOpenChange,
  shelf,
  onAddToWantToPlay,
  onOpenLogSession,
  debounceMs = 300,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [addingGameId, setAddingGameId] = useState<string | null>(null);

  const debouncedQuery = useDebouncedValue(query, debounceMs);
  const searchQuery = useGameSearchQuery(debouncedQuery, open);
  const results = searchQuery.data ?? [];

  // Atalho global Ctrl+K / Cmd+K
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => {
      window.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setActiveIndex(0);
      setAddingGameId(null);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [debouncedQuery]);

  const handleKeyDownInside = (e: React.KeyboardEvent) => {
    if (results.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    }
  };

  const handleAdd = async (game: CatalogGameDto) => {
    setAddingGameId(game.id);
    try {
      await onAddToWantToPlay(game);
    } finally {
      setAddingGameId(null);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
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

            <Dialog.Content asChild>
              <motion.div
                initial={{ opacity: 0, scale: 0.97, y: -8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: -8 }}
                transition={{ duration: 0.16, ease: "easeOut" }}
                onKeyDown={handleKeyDownInside}
                className="fixed left-1/2 top-[12%] z-50 w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 overflow-hidden rounded-2xl border border-white/[0.07] bg-[#13161D] shadow-2xl focus:outline-none"
              >
                <Dialog.Title className="sr-only">
                  Busca rápida de jogos
                </Dialog.Title>
                <Dialog.Description className="sr-only">
                  Busque jogos para adicionar em Quero Jogar ou registrar uma
                  sessão concluída.
                </Dialog.Description>

                {/* Barra de busca estilo Spotlight */}
                <div className="flex items-center gap-3 border-b border-white/[0.07] bg-[#0B0D11] px-4 py-3.5">
                  {searchQuery.isFetching ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-violet-400" />
                  ) : (
                    <Search className="h-4 w-4 shrink-0 text-zinc-400" />
                  )}

                  <input
                    type="search"
                    autoFocus
                    aria-label="Buscar jogos"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar jogos no catálogo... (ex: Elden Ring, Hollow Knight)"
                    className="flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                  />

                  <Dialog.Close
                    aria-label="Fechar busca"
                    className="rounded-lg border border-white/[0.07] bg-[#13161D] p-1 text-zinc-400 transition-colors hover:text-zinc-100"
                  >
                    <X className="h-4 w-4" />
                  </Dialog.Close>
                </div>

                {/* Lista de resultados */}
                <div className="max-h-[24rem] overflow-y-auto p-2">
                  {results.length === 0 ? (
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
                        const isOnShelf = shelf.some(
                          (entry) => entry.gameId === game.id
                        );
                        const isSelected = index === activeIndex;
                        const isAdding = addingGameId === game.id;

                        return (
                          <li
                            key={game.id}
                            role="option"
                            aria-selected={isSelected}
                            onMouseEnter={() => setActiveIndex(index)}
                            className={`flex flex-col gap-3 rounded-xl border px-3 py-2.5 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                              isSelected
                                ? "border-white/[0.1] bg-[#0B0D11]"
                                : "border-transparent hover:bg-[#0B0D11]/60"
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <img
                                src={game.coverUrl}
                                alt={game.title}
                                className="h-14 w-10 shrink-0 rounded-md border border-white/10 bg-[#0B0D11] object-cover"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="truncate text-sm font-semibold text-zinc-100">
                                    {game.title}
                                  </p>
                                  <span className="shrink-0 text-xs text-zinc-500">
                                    {game.releaseYear}
                                  </span>
                                </div>
                                <p className="truncate text-xs text-zinc-400">
                                  {game.genres.join(" • ")}
                                </p>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              {isOnShelf ? (
                                <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300">
                                  <Check className="h-3.5 w-3.5" />
                                  <span>Na estante</span>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isAdding}
                                  onClick={() => void handleAdd(game)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-[#13161D] px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-violet-500/50 hover:text-white disabled:opacity-50"
                                >
                                  <Plus className="h-3.5 w-3.5 text-violet-400" />
                                  <span>
                                    {isAdding ? "Adicionando..." : "Quero Jogar"}
                                  </span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => onOpenLogSession(game)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-violet-500"
                              >
                                <Clock className="h-3.5 w-3.5" />
                                <span>Registrar sessão</span>
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Rodapé de atalhos */}
                <footer className="flex items-center justify-between border-t border-white/[0.07] bg-[#0B0D11]/80 px-4 py-2 text-[11px] text-zinc-500">
                  <span>↑↓ navegar • Esc fechar</span>
                  <span className="inline-flex items-center gap-1">
                    <Command className="h-3 w-3" />
                    <span>Ctrl+K / Cmd+K</span>
                  </span>
                </footer>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
