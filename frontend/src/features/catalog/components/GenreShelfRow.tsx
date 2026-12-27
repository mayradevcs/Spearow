import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRowScroll } from "../../../shared/lib/useRowScroll";

export const CATALOG_BUTTON_CLASS =
  "font-hud-mono rounded-md bg-[#1a2030] px-3 py-2.5 text-xs text-zinc-200 hover:text-white sm:py-2";

export interface GenreShelfRowProps {
  title: string;
  total: number;
  onSeeAll: () => void;
  children: ReactNode;
}

/** Fileira que rola para o lado; a seta apaga quando não há mais para onde ir. */
export function GenreShelfRow({ title, total, onSeeAll, children }: GenreShelfRowProps) {
  const { track, edges, measure, scroll } = useRowScroll<HTMLDivElement>(0.8);

  return (
    <section aria-label={title} className="space-y-2">
      <div className="flex items-end justify-between gap-3 border-b border-white/[0.12] pb-1.5">
        <div className="flex items-baseline gap-3 border-l-4 border-[#8B5CF6] pl-3">
          <h2 className="font-hud-mono text-base font-medium text-white">{title}</h2>
          <span className="font-hud-mono text-xs text-[#C4B5FD]">{total}</span>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onSeeAll} className={`${CATALOG_BUTTON_CLASS} uppercase tracking-wider sm:py-1`}>
            Ver todos
          </button>
          <button type="button" aria-label={`Voltar em ${title}`} disabled={edges.start} onClick={() => scroll(-1)} className={`${CATALOG_BUTTON_CLASS} hidden disabled:opacity-30 sm:block sm:py-1`}>
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button type="button" aria-label={`Avançar em ${title}`} disabled={edges.end} onClick={() => scroll(1)} className={`${CATALOG_BUTTON_CLASS} hidden disabled:opacity-30 sm:block sm:py-1`}>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div ref={track} onScroll={measure} className="flex snap-x gap-4 overflow-x-auto pb-1 [scrollbar-color:#1e293b_transparent] [scrollbar-width:thin]">
        {children}
      </div>
    </section>
  );
}
