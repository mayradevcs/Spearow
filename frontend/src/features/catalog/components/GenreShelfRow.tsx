import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type {
  CatalogGameDto,
  GenreDiscoverySectionDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { CatalogGameCard } from "./CatalogGameCard";

export interface GenreShelfRowProps {
  section: GenreDiscoverySectionDto;
  findShelfEntry: (game: CatalogGameDto) => ShelfEntryDto | undefined;
  onInspect: (game: CatalogGameDto) => void;
  onSelectGenre: (slug: string) => void;
}

export function GenreShelfRow({
  section,
  findShelfEntry,
  onInspect,
  onSelectGenre,
}: GenreShelfRowProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  const scrollByAmount = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * Math.max(320, el.clientWidth * 0.78),
      behavior: "smooth",
    });
  };

  return (
    <section aria-label={`Populares em ${section.name}`} className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 border-l-2 border-[#38BDF8] pl-2.5">
          <h2 className="text-lg font-semibold text-white">{section.name}</h2>
          <span className="font-hud-mono text-xs text-slate-400">
            {section.games.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectGenre(section.slug)}
            className="font-hud-mono rounded-md bg-[#111622] px-2.5 py-1 text-[10px] uppercase tracking-wider text-slate-300 hover:bg-white/[0.08] hover:text-[#38BDF8] transition-colors"
          >
            Ver todos
          </button>
          <button
            type="button"
            aria-label={`Rolar ${section.name} para a esquerda`}
            onClick={() => scrollByAmount(-1)}
            className="hidden sm:inline-flex items-center justify-center rounded-md bg-[#111622] p-1 text-slate-400 hover:bg-white/[0.08] hover:text-white transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={`Rolar ${section.name} para a direita`}
            onClick={() => scrollByAmount(1)}
            className="hidden sm:inline-flex items-center justify-center rounded-md bg-[#111622] p-1 text-slate-400 hover:bg-white/[0.08] hover:text-white transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="flex gap-4 overflow-x-auto pb-1 snap-x snap-mandatory [scrollbar-width:thin] [scrollbar-color:#1e293b_transparent]"
      >
        {section.games.map((game) => (
          <CatalogGameCard
            key={`${section.slug}-${game.igdbId}-${game.id}`}
            game={game}
            shelfEntry={findShelfEntry(game)}
            onInspect={onInspect}
            className="w-[164px] sm:w-[176px] lg:w-[188px] shrink-0 snap-start"
          />
        ))}
      </div>
    </section>
  );
}
