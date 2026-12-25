import { RotateCcw } from "lucide-react";
import type { CompletionTier, ShelfEntryDto } from "../../../shared/api/types";
import type { DiaryRunEntry } from "../lib/completedDiary";

const DIARY_ROW_TIER_LABEL: Record<CompletionTier, string | null> = {
  None: null,
  MainStory: "História",
  Explorer: "Explorador",
  Platinum: "100%",
};

export interface DiaryListRowProps {
  item: DiaryRunEntry;
  onSelect?: (entry: ShelfEntryDto) => void;
  compact?: boolean;
}

export function DiaryListRow({
  item,
  onSelect,
  compact = false,
}: DiaryListRowProps) {
  const { entry, run, runNumber } = item;
  const tierLabel = DIARY_ROW_TIER_LABEL[run.completionTier];
  const isPlatinum = run.completionTier === "Platinum";

  return (
    <button
      type="button"
      onClick={() => onSelect?.(entry)}
      aria-label={`Ver save slots de ${entry.title}`}
      data-diary-preview-row={compact ? "true" : undefined}
      className={`group flex w-full cursor-pointer items-center gap-2.5 text-left transition-colors rounded-sm hover:bg-white/[0.04] focus:outline-none focus-visible:bg-white/[0.05] ${
        compact ? "h-[60px] py-1.5" : "px-3.5 py-3"
      }`}
    >
      <div
        className={`flex shrink-0 flex-col items-center justify-center gap-1 text-[11px] font-semibold tabular-nums text-zinc-300 ${
          compact ? "w-11" : "w-10"
        }`}
      >
        <span>#{runNumber}</span>
        {run.isReplay && (
          <span className="flex items-center gap-0.5 text-[9px] font-medium text-[#A78BFA]">
            <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
            Replay
          </span>
        )}
      </div>

      <div
        className={`shrink-0 overflow-hidden rounded-md border border-white/[0.08] bg-[#0B0F17] ${
          compact ? "h-12 w-9" : "h-14 w-10"
        }`}
      >
        {entry.coverUrl ? (
          <img
            src={entry.coverUrl}
            alt={entry.title}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[8px] text-zinc-600">
            SP
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-baseline gap-1.5">
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-zinc-100 transition-colors group-hover:text-[#D8B4FE]">
            {entry.title}
          </span>
          {!compact && entry.releaseYear > 0 && (
            <span className="shrink-0 text-[11px] tabular-nums text-zinc-300">
              {entry.releaseYear}
            </span>
          )}
        </div>
        <div
          className={`truncate text-[11px] ${
            compact ? "text-[#94A3B8]" : "text-zinc-300"
          }`}
        >
          {run.platform}
          {compact && entry.releaseYear > 0 && <span> · {entry.releaseYear}</span>}
          {compact && tierLabel && <span> · {tierLabel}</span>}
        </div>
      </div>
      {!compact && tierLabel && (
        <span
          className={`shrink-0 pl-1 text-[11px] ${
            isPlatinum ? "font-semibold text-[#C4B5FD]" : "text-zinc-300"
          }`}
        >
          {tierLabel}
        </span>
      )}
    </button>
  );
}
