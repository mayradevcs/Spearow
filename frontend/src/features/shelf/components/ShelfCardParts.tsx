import type { ShelfEntryDto } from "../../../shared/api/types";

export function ShelfCardCoverButton({
  entry,
  onOpenCampaignDrawer,
  className,
}: {
  entry: ShelfEntryDto;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
  className: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpenCampaignDrawer?.(entry)}
      aria-label={`Ver save slots de ${entry.title}`}
      className={className}
    >
      {entry.coverUrl ? (
        <img
          src={entry.coverUrl}
          alt={entry.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[#161C2B] text-[9px] text-zinc-500">
          SEM CAPA
        </div>
      )}
    </button>
  );
}
