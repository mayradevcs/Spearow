import { AlertCircle } from "lucide-react";
import type {
  CatalogGameDto,
  GenreDiscoverySectionDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { CatalogGameCard } from "./CatalogGameCard";
import { GenreShelfRow } from "./GenreShelfRow";

export function CatalogCardSkeletonGrid({ count = 12 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="animate-pulse">
          <div className="aspect-[3/4] w-full rounded-lg bg-[#111622]" />
          <div className="mt-2 space-y-1.5">
            <div className="h-3.5 w-4/5 rounded bg-white/[0.06]" />
            <div className="h-3 w-1/2 rounded bg-white/[0.04]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export interface CatalogDiscoveryViewProps {
  effectiveSections: GenreDiscoverySectionDto[];
  activeSection: GenreDiscoverySectionDto | null;
  isDiscovering: boolean;
  discoverError: string | null;
  findShelfEntry: (game: CatalogGameDto) => ShelfEntryDto | undefined;
  onSelectGenre: (slug: string) => void;
  onInspect: (game: CatalogGameDto) => void;
}

export function CatalogDiscoveryView({
  effectiveSections,
  activeSection,
  isDiscovering,
  discoverError,
  findShelfEntry,
  onSelectGenre,
  onInspect,
}: CatalogDiscoveryViewProps) {
  return (
    <div className="space-y-6">
      {discoverError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{discoverError}</span>
        </div>
      )}

      {isDiscovering && effectiveSections.length === 0 ? (
        <div className="space-y-6">
          {Array.from({ length: 2 }).map((_, sectionIdx) => (
            <div key={sectionIdx} className="space-y-3">
              <div className="h-5 w-36 rounded bg-white/[0.06] animate-pulse" />
              <CatalogCardSkeletonGrid count={6} />
            </div>
          ))}
        </div>
      ) : effectiveSections.length === 0 ? (
        discoverError ? null : (
        <div className="rounded-xl bg-[#111622] p-10 text-center space-y-1.5">
          <p className="text-base font-semibold text-slate-200">
            Catálogo em preparação
          </p>
          <p className="text-xs text-slate-400">
            Use a barra de busca acima para encontrar qualquer campanha no
            catálogo.
          </p>
        </div>
        )
      ) : activeSection ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 border-l-2 border-[#38BDF8] pl-2.5">
              <h2 className="text-lg font-semibold text-white">
                {activeSection.name}
              </h2>
              <span className="font-hud-mono text-xs text-slate-400">
                {activeSection.games.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectGenre("all")}
              className="font-hud-mono text-xs text-[#38BDF8] hover:underline"
            >
              ← Todos
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {activeSection.games.map((game) => (
              <CatalogGameCard
                key={`${activeSection.slug}-${game.igdbId}-${game.id}`}
                game={game}
                shelfEntry={findShelfEntry(game)}
                onInspect={onInspect}
              />
            ))}
          </div>
        </section>
      ) : (
        <div className="space-y-6">
          {effectiveSections.map((section) => (
            <GenreShelfRow
              key={section.slug}
              section={section}
              findShelfEntry={findShelfEntry}
              onInspect={onInspect}
              onSelectGenre={onSelectGenre}
            />
          ))}
        </div>
      )}
    </div>
  );
}
