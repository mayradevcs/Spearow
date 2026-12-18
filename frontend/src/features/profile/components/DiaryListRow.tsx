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

export function DiaryListRow({ item, onSelect }: DiaryListRowProps) {
  const { entry, run, runNumber } = item;
  const tierLabel = DIARY_ROW_TIER_LABEL[run.completionTier];
  const isPlatinum = run.completionTier === "Platinum";

  return (
    <button
      type="button"
      onClick={() => onSelect?.(entry)}
      aria-label={`Ver save slots de ${entry.title}`}
      className="group flex w-full cursor-pointer items-center gap-3 border-b border-white/[0.05] px-3.5 py-2.5 text-left transition-colors last:border-b-0 hover:bg-white/[0.03] focus:outline-none focus-visible:bg-white/[0.05]"
    >
      <div
        title={run.isReplay ? "Replay" : `Run #${runNumber}`}
        className={`font-hud-mono flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold tabular-nums ${
          run.isReplay
            ? "bg-[#8B5CF6]/15 text-[#C4B5FD]"
            : "bg-white/[0.04] text-zinc-300"
        }`}
      >
        {run.isReplay ? (
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
        ) : (
          `#${runNumber}`
        )}
      </div>

      <div className="h-10 w-7 shrink-0 overflow-hidden rounded-md bg-[#0B0F17] ring-1 ring-white/[0.08]">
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
        <div className="font-hud-mono flex items-center gap-1.5 truncate text-[11px] text-zinc-300">
          <span className="truncate">{run.platform}</span>
          {tierLabel && (
            <>
              <span className="text-zinc-500">·</span>
              <span
                className={
                  isPlatinum ? "font-semibold text-[#C4B5FD]" : "text-zinc-300"
                }
              >
                {tierLabel}
              </span>
            </>
          )}
        </div>
      </div>
    </button>
  );
}
