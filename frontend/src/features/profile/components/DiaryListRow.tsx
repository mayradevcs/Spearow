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
      className={`group flex w-full cursor-pointer items-center gap-3 border-b border-white/[0.05] px-3.5 text-left transition-colors last:border-b-0 hover:bg-white/[0.03] focus:outline-none focus-visible:bg-white/[0.05] ${
        compact ? "h-[68px] py-2" : "py-3"
      }`}
    >
      <div
        className="font-hud-mono flex w-10 shrink-0 flex-col items-center justify-center gap-1 text-[11px] font-semibold tabular-nums text-zinc-300"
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
        className={`shrink-0 overflow-hidden rounded-md bg-[#0B0F17] ring-1 ring-white/[0.08] ${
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
          <span className="truncate text-sm font-medium text-zinc-100 transition-colors group-hover:text-[#D8B4FE]">
            {entry.title}
          </span>
          {entry.releaseYear > 0 && (
            <span className="font-hud-mono shrink-0 text-[11px] tabular-nums text-zinc-300">
              {entry.releaseYear}
            </span>
          )}
        </div>
        <div className="font-hud-mono truncate text-[11px] text-zinc-300">
          {run.platform}
        </div>
      </div>
      {tierLabel && (
        <span
          className={`font-hud-mono shrink-0 pl-1 text-[11px] ${
            isPlatinum ? "font-semibold text-[#C4B5FD]" : "text-zinc-300"
          }`}
        >
          {tierLabel}
        </span>
      )}
    </button>
  );
}
