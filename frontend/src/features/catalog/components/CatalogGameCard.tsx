import { Plus, Users } from "lucide-react";
import type { CatalogGameDto, ShelfEntryDto } from "../../../shared/api/types";
import {
  formatUnreleasedTag,
  getShelfStatusMeta,
  SHELF_STATUS_LABELS,
  SHELF_STATUS_TEXT_CLASS,
} from "../../../shared/constants/shelfStatus";
import { useDlcCount } from "../../../shared/dlc/dlcApi";
import { formatCampaignHours } from "../../../shared/lib/formatters";
import { canRemoveFromBacklog } from "../hooks/useRemoveFromBacklog";
import { isCooperative } from "../lib/dossierHelpers";

export interface CatalogGameCardProps {
  game: CatalogGameDto;
  shelfEntry?: ShelfEntryDto;
  isSaving: boolean;
  onInspect: (game: CatalogGameDto) => void;
  onAddToBacklog: (game: CatalogGameDto) => void;
  onRemoveFromBacklog: (entry: ShelfEntryDto) => void;
  className?: string;
}

export function CatalogGameCard({
  game,
  shelfEntry,
  isSaving,
  onInspect,
  onAddToBacklog,
  onRemoveFromBacklog,
  className = "",
}: CatalogGameCardProps) {
  const dlcCount = useDlcCount(game.igdbId);
  const hours = formatCampaignHours(game.mainStoryMinutes);
  const info = [
    game.isUnreleased ? formatUnreleasedTag(game.releaseYear, game.firstReleaseDate) : game.releaseYear || null,
    hours && `~${hours}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const StatusIcon = shelfEntry && getShelfStatusMeta(shelfEntry.status).icon;
  const statusClass = "font-hud-mono mt-1 inline-flex items-center gap-1.5 py-1 text-[11px] uppercase tracking-wider";

  return (
    <article className={`flex min-w-0 flex-col items-start ${className}`}>
      <button type="button" aria-label={`Ver detalhes de ${game.title}`} onClick={() => onInspect(game)} className="group w-full text-left">
        <span className="block aspect-[3/4] w-full overflow-hidden rounded-lg bg-[#111622]">
          {game.coverUrl ? (
            // A capa surge quando termina de baixar, em vez de pintar aos pedaços.
            <img
              src={game.coverUrl}
              alt={game.title}
              loading="lazy"
              onLoad={(e) => e.currentTarget.classList.remove("opacity-0")}
              onError={(e) => e.currentTarget.classList.remove("opacity-0")}
              className="h-full w-full object-cover opacity-0 transition-[opacity,filter] duration-300 group-hover:brightness-110"
            />
          ) : (
            <span className="font-hud-mono flex h-full items-center justify-center text-xs text-zinc-400">Sem capa</span>
          )}
        </span>
        <span className="mt-2 block truncate text-sm font-semibold text-white group-hover:text-[#D8B4FE]" title={game.title}>
          {game.title}
        </span>
      </button>
      <p className="font-hud-mono flex w-full items-center gap-1.5 text-xs text-zinc-400">
        <span className="truncate" title={hours ? `~${hours} para terminar a história` : undefined}>{info}</span>
        {isCooperative(game) && <Users aria-label="Cooperativo" className="h-3.5 w-3.5 shrink-0 text-[#7DD3FC]" />}
        {dlcCount > 0 && <span className="ml-auto shrink-0 text-[#C4B5FD]">+{dlcCount} DLC</span>}
      </p>
      {shelfEntry && StatusIcon && canRemoveFromBacklog(shelfEntry) ? (
        <button
          type="button"
          aria-pressed
          title="Clique para tirar do Quero Jogar"
          disabled={isSaving}
          onClick={() => onRemoveFromBacklog(shelfEntry)}
          className={`${statusClass} transition-[filter] hover:brightness-125 disabled:opacity-50 ${SHELF_STATUS_TEXT_CLASS[shelfEntry.status]}`}
        >
          <StatusIcon className="h-3.5 w-3.5" />
          {SHELF_STATUS_LABELS[shelfEntry.status]}
        </button>
      ) : shelfEntry && StatusIcon ? (
        <p className={`${statusClass} ${SHELF_STATUS_TEXT_CLASS[shelfEntry.status]}`}>
          <StatusIcon className="h-3.5 w-3.5" />
          {SHELF_STATUS_LABELS[shelfEntry.status]}
        </p>
      ) : (
        <button
          type="button"
          disabled={isSaving}
          onClick={() => onAddToBacklog(game)}
          className="hud-cut-sm font-hud-mono mt-1 inline-flex items-center gap-1 bg-[#1a2030] px-2 py-1 text-[10px] uppercase tracking-wider text-zinc-300 transition-[filter] hover:brightness-125 disabled:opacity-50"
        >
          <Plus className="h-3 w-3" />
          {isSaving ? "Salvando..." : "Quero jogar"}
        </button>
      )}
    </article>
  );
}
