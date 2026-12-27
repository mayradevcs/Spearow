import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { CatalogGameDto, ShelfEntryDto } from "../../../shared/api/types";
import type { GameDossierModalProps } from "../../catalog";
import { useRowScroll } from "../../../shared/lib/useRowScroll";
import { findOnShelf } from "../lib/toCatalogGame";
import { HomeSection } from "./HomeSection";

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const ARROW_CLASS = "rounded-md bg-[#1a2030] px-3 py-1 text-zinc-200 hover:text-white disabled:opacity-30";

/** Lê a data do texto, sem passar pelo fuso: o lançamento não muda de dia conforme o país. */
const shortDate = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

export function UpcomingGames({
  games,
  shelf,
  onViewGame,
  onOpen,
  onAddToShelf,
}: {
  games: CatalogGameDto[];
  shelf: ShelfEntryDto[];
  onViewGame: (game: CatalogGameDto) => void;
  onOpen: (entry: ShelfEntryDto) => void;
  onAddToShelf: GameDossierModalProps["onAddToShelf"];
}) {
  const [addingId, setAddingId] = useState<string | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  // Uma largura visível mais o vão entre as capas: o encaixe para na quinta seguinte.
  const { track, edges, measure, scroll } = useRowScroll<HTMLUListElement>(1);

  const wantToPlay = async (game: CatalogGameDto) => {
    setAddingId(game.id);
    setHasFailed(false);
    try {
      await onAddToShelf({ gameId: game.id, game, platform: "", status: "quero-jogar" });
    } catch {
      setHasFailed(true);
    } finally {
      setAddingId(null);
    }
  };

  return (
    <HomeSection
      title="Chegando"
      aside={
        <div className="-my-1 hidden gap-2 self-center sm:flex">
          <button type="button" aria-label="Voltar nos lançamentos" disabled={edges.start} onClick={() => scroll(-1)} className={ARROW_CLASS}>
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button type="button" aria-label="Avançar nos lançamentos" disabled={edges.end} onClick={() => scroll(1)} className={ARROW_CLASS}>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      }
    >
      <ul ref={track} onScroll={measure} className="flex snap-x gap-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {games.map((game) => {
          const onShelf = findOnShelf(shelf, game);
          return (
            <li key={game.id} className="flex w-[44%] shrink-0 snap-start flex-col gap-2 sm:w-[calc((100%-3rem)/5)]">
              <button type="button" aria-label={`Ver ${game.title}`} onClick={() => onViewGame(game)} className="group block overflow-hidden rounded-md bg-[#161C2B]">
                {game.coverUrl ? (
                  <img loading="lazy" decoding="async" src={game.coverUrl} alt="" className="aspect-[3/4] w-full object-cover transition-[filter] duration-300 group-hover:brightness-110" />
                ) : (
                  <span className="block aspect-[3/4] w-full" />
                )}
              </button>
              <button type="button" onClick={() => onViewGame(game)} className="group flex flex-col text-left">
                {game.firstReleaseDate && (
                  <span className="font-hud-mono text-xs uppercase tracking-wider text-[#D8B4FE]">{shortDate(game.firstReleaseDate)}</span>
                )}
                {/* Duas linhas sempre reservadas: os botões ficam alinhados. */}
                <span className="line-clamp-2 min-h-10 text-sm font-semibold text-white group-hover:text-[#D8B4FE]">{game.title}</span>
              </button>
              <button
                type="button"
                disabled={addingId === game.id}
                onClick={() => (onShelf ? onOpen(onShelf) : void wantToPlay(game))}
                className="botao-principal inline-flex items-center justify-center gap-1 whitespace-nowrap py-1 text-[11px] font-semibold [--cor:#a78bfa] disabled:opacity-45"
              >
                {onShelf ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                {onShelf ? "Na sua lista" : "Quero jogar"}
              </button>
            </li>
          );
        })}
      </ul>
      {hasFailed && (
        <p role="alert" className="text-xs text-rose-300">
          Não foi possível adicionar agora. Tente de novo.
        </p>
      )}
    </HomeSection>
  );
}
