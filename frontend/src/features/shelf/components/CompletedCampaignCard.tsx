import { RotateCcw } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { COMPLETED_TIER_LABEL } from "../../../shared/constants/shelfStatus";
import { resolveCompletedRuns } from "../../../shared/lib/campaignRuns";
import { getEntryMetaLine } from "./shelfCardHelpers";
import { ShelfCardReleaseYear } from "./ShelfCardParts";

export interface CompletedCampaignCardProps {
  entry: ShelfEntryDto;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
  testIdPrefix?: string;
}

export function CompletedCampaignCard({
  entry,
  onOpenCampaignDrawer,
  testIdPrefix = "shelf-completed-card",
}: CompletedCampaignCardProps) {
  const completedRuns = resolveCompletedRuns(entry);
  const completionsCount = completedRuns.length;
  const visibleRuns = completedRuns.slice(0, 2);
  const hiddenRunsCount = Math.max(0, completionsCount - 2);
  const metaLine = getEntryMetaLine(entry);

  return (
    <article
      data-testid={`${testIdPrefix}-${entry.id}`}
      className="group/completed relative flex overflow-hidden rounded-xl border border-white/10 bg-[#111622] p-3.5 transition-colors hover:border-[#8B5CF6]/45"
    >
      <div className="flex flex-1 gap-3.5">
        <button
          type="button"
          onClick={() => onOpenCampaignDrawer?.(entry)}
          aria-label={`Ver save slots de ${entry.title}`}
          className="group relative aspect-[3/4] w-[72px] sm:w-20 shrink-0 self-start overflow-hidden rounded-md border border-white/10 bg-[#0B0F17] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
        >
          {entry.coverUrl ? (
            <img
              src={entry.coverUrl}
              alt={entry.title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[9px] text-zinc-500">
              SEM CAPA
            </div>
          )}
        </button>

        <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-baseline justify-between gap-2">
              <button
                type="button"
                onClick={() => onOpenCampaignDrawer?.(entry)}
                className="min-w-0 flex-1 text-left focus:outline-none"
              >
                <h3
                  title={entry.title}
                  className="font-sans truncate text-sm sm:text-base font-semibold text-zinc-100 transition-colors hover:text-[#D8B4FE]"
                >
                  {entry.title}
                </h3>
              </button>
              <ShelfCardReleaseYear
                releaseYear={entry.releaseYear}
                firstReleaseDate={entry.firstReleaseDate}
                isUnreleased={entry.isUnreleased}
              />
            </div>

            {metaLine && (
              <p className="truncate text-xs text-slate-400" title={metaLine}>
                {metaLine}
              </p>
            )}
          </div>

          <div
            data-testid={`completed-runs-list-${entry.id}`}
            className="space-y-1"
          >
            {visibleRuns.map((run, idx) => {
              const tierLabel =
                run.completionTier !== "None"
                  ? COMPLETED_TIER_LABEL[run.completionTier]
                  : null;
              const isLastVisible = idx === visibleRuns.length - 1;
              return (
                <div
                  key={run.id}
                  data-testid={`completed-run-item-${run.id}`}
                  className="font-hud-mono flex flex-wrap items-center justify-between gap-1.5 rounded-md bg-[#0B0F17]/70 px-2.5 py-1 text-[11px] text-zinc-300"
                >
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="font-semibold text-[#38BDF8]">
                      Run #{idx + 1}
                    </span>
                    <span className="text-zinc-600">·</span>
                    <span className="text-zinc-100">{run.platform}</span>
                    <span className="text-zinc-600">·</span>
                    <span className="tabular-nums text-[#D8B4FE]">
                      {run.completedYear ?? "Sem ano"}
                    </span>
                    {tierLabel && (
                      <>
                        <span className="text-zinc-600">·</span>
                        <span className="text-zinc-400">{tierLabel}</span>
                      </>
                    )}
                  </div>

                  {isLastVisible && run.isReplay && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-[#D8B4FE]">
                      <RotateCcw className="h-2.5 w-2.5" />
                      <span>Replay</span>
                    </span>
                  )}
                </div>
              );
            })}

            {hiddenRunsCount > 0 && (
              <button
                type="button"
                onClick={() => onOpenCampaignDrawer?.(entry)}
                className="font-hud-mono inline-flex items-center pt-0.5 text-[11px] font-medium text-[#D8B4FE] transition-colors hover:text-white hover:underline focus:outline-none"
              >
                +{hiddenRunsCount} {hiddenRunsCount === 1 ? "run" : "runs"} no histórico →
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
            {completionsCount > 1 ? (
              <span className="font-hud-mono text-zinc-400">
                {completionsCount}x zerado
              </span>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={() => onOpenCampaignDrawer?.(entry)}
              className="font-medium text-zinc-400 transition-colors hover:text-[#D8B4FE] focus:outline-none"
            >
              Ver detalhes
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
