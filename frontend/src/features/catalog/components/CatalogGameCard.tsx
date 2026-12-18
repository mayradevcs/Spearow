import { Clock } from "lucide-react";
import type { CatalogGameDto, ShelfEntryDto } from "../../../shared/api/types";
import {
  formatUnreleasedTag,
  getShelfStatusMeta,
  SHELF_STATUS_LABELS,
} from "../../../shared/constants/shelfStatus";
import { formatCampaignHours } from "../../../shared/lib/formatters";

export interface CatalogGameCardProps {
  game: CatalogGameDto;
  shelfEntry?: ShelfEntryDto;
  onInspect: (game: CatalogGameDto) => void;
  className?: string;
}

export function CatalogGameCard({
  game,
  shelfEntry,
  onInspect,
  className = "",
}: CatalogGameCardProps) {
  const avgTimeLabel =
    formatCampaignHours(game.mainStoryMinutes) ??
    formatCampaignHours(game.explorerMinutes) ??
    formatCampaignHours(game.timeToBeatNormallyMinutes);

  const statusMeta = shelfEntry ? getShelfStatusMeta(shelfEntry.status) : null;

  return (
    <article className={className}>
      <button
        type="button"
        onClick={() => onInspect(game)}
        aria-label={`Ver detalhes de ${game.title}`}
        className="group block w-full text-left focus:outline-none"
      >
        <div className="relative aspect-[3/4] w-full rounded-lg overflow-hidden bg-[#111622] transition-transform duration-200 group-hover:-translate-y-0.5 group-focus-visible:ring-2 group-focus-visible:ring-[#38BDF8]">
          {game.coverUrl ? (
            <img
              src={game.coverUrl}
              alt={game.title}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#111622] font-hud-mono text-xs text-slate-500">
              SEM CAPA
            </div>
          )}

          {game.isUnreleased && (
            <span className="font-hud-mono absolute top-2 left-2 inline-flex items-center rounded-md bg-[#0B0F17]/85 px-2 py-0.5 text-[10px] font-medium text-amber-200 ring-1 ring-amber-400/30 backdrop-blur-sm">
              {formatUnreleasedTag(game.releaseYear, game.firstReleaseDate)}
            </span>
          )}

          {shelfEntry && statusMeta && (
            <span className="font-hud-mono absolute top-2 right-2 inline-flex items-center gap-1.5 rounded-md bg-[#0B0F17]/85 px-2 py-0.5 text-[10px] font-medium text-slate-100 ring-1 ring-white/10 backdrop-blur-sm">
              <span
                className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                aria-hidden="true"
              />
              <span>{SHELF_STATUS_LABELS[shelfEntry.status]}</span>
            </span>
          )}
        </div>

        <div className="mt-2">
          <h3
            title={game.title}
            className="text-sm font-medium text-slate-100 truncate transition-colors group-hover:text-[#38BDF8]"
          >
            {game.title}
          </h3>
          {(game.releaseYear > 0 || avgTimeLabel) && (
            <div className="mt-1.5 flex min-h-[22px] items-center justify-between gap-2">
              <span className="font-hud-mono text-xs text-slate-400">
                {game.releaseYear > 0 ? game.releaseYear : ""}
              </span>
              {avgTimeLabel && (
                <span className="font-hud-mono inline-flex items-center gap-1 rounded bg-[#38BDF8]/10 px-1.5 py-0.5 text-xs font-medium text-[#38BDF8]">
                  <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>~{avgTimeLabel}</span>
                </span>
              )}
            </div>
          )}
        </div>
      </button>
    </article>
  );
}
