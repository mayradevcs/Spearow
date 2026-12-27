import { useEffect, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Search, Users, X } from "lucide-react";
import type { CatalogGameDto, ShelfEntryDto } from "../../../shared/api/types";
import {
  getShelfStatusMeta,
  SHELF_STATUS_LABELS,
  SHELF_STATUS_TEXT_CLASS,
} from "../../../shared/constants/shelfStatus";
import { formatCampaignHours } from "../../../shared/lib/formatters";
import {
  MIN_SEARCH_QUERY_LENGTH,
  SEARCH_DEBOUNCE_MS,
  useDebouncedValue,
} from "../../../shared/lib/useDebouncedValue";
import { PlatformIcon } from "../../../shared/ui/PlatformIcon";
import { useGameSearchQuery } from "../api/gamesApi";

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shelf: ShelfEntryDto[];
  onSelectGame?: (game: CatalogGameDto) => void;
  debounceMs?: number;
}

export function CommandPalette({ open, onOpenChange, ...results }: CommandPaletteProps) {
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

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80" />
        <Dialog.Content aria-describedby={undefined} className="janela-ficha fixed inset-x-4 top-[10vh] z-50 mx-auto max-w-2xl overflow-hidden rounded-xl border border-white/10 bg-[#111622] focus:outline-none">
          <Dialog.Title className="sr-only">Busca rápida de jogos</Dialog.Title>
          {/* Montado só com a janela aberta: fechar zera o que foi digitado. */}
          <PaletteBody {...results} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function PaletteBody({
  shelf,
  onSelectGame,
  debounceMs = SEARCH_DEBOUNCE_MS,
}: Pick<CommandPaletteProps, "shelf" | "onSelectGame" | "debounceMs">) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const debouncedQuery = useDebouncedValue(query, debounceMs);
  const searchQuery = useGameSearchQuery(debouncedQuery, true);
  const games = searchQuery.data ?? [];

  useEffect(() => setActiveIndex(0), [debouncedQuery]);

  const handleKeyDown = (e: ReactKeyboardEvent) => {
    if (!games.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (i + (e.key === "ArrowDown" ? 1 : games.length - 1)) % games.length);
    } else if (e.key === "Enter" && onSelectGame && games[activeIndex]) {
      e.preventDefault();
      onSelectGame(games[activeIndex]);
    }
  };

  return (
    <div onKeyDown={handleKeyDown}>
      <div className="flex items-center gap-3 border-b border-white/[0.12] px-4 py-3">
        <Search className={`h-4 w-4 shrink-0 ${searchQuery.isFetching ? "animate-pulse text-[#C4B5FD]" : "text-zinc-400"}`} />
        <input
          type="search"
          autoFocus
          aria-label="Buscar jogos"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por título..."
          className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        <Dialog.Close aria-label="Fechar busca" className="p-1 text-zinc-400 hover:text-white">
          <X className="h-4 w-4" />
        </Dialog.Close>
      </div>

      <div className="max-h-[60vh] overflow-y-auto [scrollbar-color:#1e293b_transparent] [scrollbar-width:thin]">
        {searchQuery.isError && !games.length ? (
          <p role="alert" className="py-10 text-center text-sm text-rose-200">
            Não foi possível buscar jogos no momento
          </p>
        ) : !games.length ? (
          <p role="status" className="py-10 text-center text-sm text-zinc-400">
            {searchQuery.isFetching ? "Buscando..." : "Nenhum jogo encontrado"}
          </p>
        ) : (
          <ul role="listbox" aria-label="Jogos">
            {games.map((game, index) => {
              const entry = shelf.find(
                (e) => e.gameId === game.id || (game.igdbId > 0 && e.igdbId === game.igdbId)
              );
              const StatusIcon = entry && getShelfStatusMeta(entry.status).icon;
              const hours = formatCampaignHours(game.mainStoryMinutes);
              const active = index === activeIndex;
              return (
                <li key={game.id} role="option" aria-selected={active} onMouseEnter={() => setActiveIndex(index)} className="border-b border-white/[0.06] last:border-0">
                  <button
                    type="button"
                    onClick={() => onSelectGame?.(game)}
                    className={`flex w-full items-center gap-3 border-l-4 px-3 py-2 text-left ${active ? "border-[#8B5CF6] bg-white/[0.05]" : "border-transparent"}`}
                  >
                    <span className="h-16 w-12 shrink-0 overflow-hidden bg-[#0B0F17]">
                      {game.coverUrl && <img src={game.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-white">{game.title}</span>
                      <span className="font-hud-mono flex items-center gap-1.5 text-xs text-zinc-400">
                        {[game.releaseYear || null, hours && `~${hours}`].filter(Boolean).join(" · ")}
                        {game.gameModes.includes("Cooperativo") && <Users aria-label="Cooperativo" className="h-3.5 w-3.5 text-[#7DD3FC]" />}
                      </span>
                      <span className="mt-1 flex items-center gap-2 text-zinc-400">
                        {game.officialPlatforms.slice(0, 5).map((platform) => (
                          <span key={platform} title={platform}>
                            <PlatformIcon platform={platform} className="h-3.5 w-3.5" />
                            <span className="sr-only">{platform}</span>
                          </span>
                        ))}
                      </span>
                    </span>
                    {entry && StatusIcon && (
                      <span className={`font-hud-mono inline-flex shrink-0 items-center gap-1.5 text-[11px] uppercase tracking-wider ${SHELF_STATUS_TEXT_CLASS[entry.status]}`}>
                        <StatusIcon className="h-3.5 w-3.5" />
                        {SHELF_STATUS_LABELS[entry.status]}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="font-hud-mono border-t border-white/[0.12] px-4 py-2 text-[11px] text-zinc-500">
        {debouncedQuery.trim().length < MIN_SEARCH_QUERY_LENGTH
          ? `Digite ${MIN_SEARCH_QUERY_LENGTH}+ letras`
          : "↑↓ navegar · Enter abrir"}{" "}
        · Esc fechar
      </p>
    </div>
  );
}
