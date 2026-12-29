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
}

export function DiaryListRow({
  item,
  onSelect,
}: DiaryListRowProps) {
  const { entry, run, runNumber } = item;
  const tierLabel = DIARY_ROW_TIER_LABEL[run.completionTier];

  return (
    <button
      type="button"
      onClick={() => onSelect?.(entry)}
      aria-label={`Ver save slots de ${entry.title}`}
      data-diary-preview-row="true"
      className="group flex h-[60px] w-full cursor-pointer items-center gap-2.5 rounded-sm py-1.5 text-left transition-colors hover:bg-white/[0.04] focus:outline-none focus-visible:bg-white/[0.05]"
    >
      <div className="flex w-11 shrink-0 flex-col items-center justify-center gap-1 text-[0.6875rem] font-semibold tabular-nums text-zinc-300">
        <span>#{runNumber}</span>
        {run.isReplay && (
          <span role="img" aria-label="Replay" title="Replay" className="text-[#A78BFA]">
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
          </span>
        )}
      </div>

      <div className="h-12 w-9 shrink-0 overflow-hidden rounded-md border border-white/[0.08] bg-[#0B0F17]">
        {entry.coverUrl ? (
          <img
            src={entry.coverUrl}
            alt={entry.title}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[0.5rem] text-zinc-600">
            SP
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-zinc-100 transition-colors group-hover:text-[#D8B4FE]">
          {entry.title}
        </span>
        <div className="truncate text-[0.6875rem] text-[#94A3B8]">
          {run.platform}
          {entry.releaseYear > 0 && <span> · {entry.releaseYear}</span>}
          {tierLabel && <span> · {tierLabel}</span>}
        </div>
      </div>
    </button>
  );
}
