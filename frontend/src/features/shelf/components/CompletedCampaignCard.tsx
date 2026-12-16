import {
  ArrowUpRight,
  BookmarkCheck,
  Clock,
  RotateCcw,
  Trophy,
} from "lucide-react";
import type {
  CampaignRun,
  CompletionTier,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { normalizeCanonicalPlatform } from "../../../shared/constants/platforms";
import {
  abbreviatePlatform,
  formatDurationCompact,
} from "../../../shared/lib/formatters";

export const COMPLETED_TIER_LABEL: Record<CompletionTier, string | null> = {
  None: null,
  MainStory: "História",
  Explorer: "Explorador",
  Platinum: "Platina",
};

export function resolveCompletedRuns(entry: ShelfEntryDto): CampaignRun[] {
  const explicitCompleted = (entry.runs ?? []).filter(
    (run) => run.status === "finalizados"
  );
  if (explicitCompleted.length > 0) {
    return explicitCompleted;
  }

  if (entry.status !== "finalizados") {
    return [];
  }

  const fallbackPlatform =
    normalizeCanonicalPlatform(entry.playedPlatform) ??
    (entry.playedPlatform?.trim() || null) ??
    abbreviatePlatform(entry.platform);
  const fallbackYear =
    entry.completionYear ?? entry.completion?.completionYear ?? null;
  const fallbackTier: CompletionTier =
    entry.completionTier && entry.completionTier !== "None"
      ? entry.completionTier
      : entry.completion?.completed100Percent
        ? "Platinum"
        : "MainStory";

  return [
    {
      id: `fallback-run-${entry.id}`,
      platform: fallbackPlatform,
      status: "finalizados",
      completionTier: fallbackTier,
      completedYear: fallbackYear,
      isReplay: false,
      totalMinutes: entry.totalMinutes > 0 ? entry.totalMinutes : 0,
    },
  ];
}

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
  const visibleRuns = completedRuns.slice(0, 3);
  const hiddenRunsCount = Math.max(0, completionsCount - 3);
  const primaryGenre = entry.genres?.[0] ?? null;
  const checkpoint = entry.lastCheckpointNote ?? entry.lastNote;
  const baseSubtitleParts =
    entry.genres && entry.genres.length >= 2
      ? entry.genres.slice(0, 2)
      : [primaryGenre, entry.gameModes?.[0]].filter(Boolean);
  const completedSubtitleParts = [
    ...baseSubtitleParts,
    ...(entry.sessionCount > 0
      ? [
          `${entry.sessionCount} ${entry.sessionCount === 1 ? "sessão" : "sessões"}`,
        ]
      : []),
  ];

  return (
    <article
      data-testid={`${testIdPrefix}-${entry.id}`}
      className="group/completed relative flex h-full flex-col overflow-hidden rounded-md border border-[#8B5CF6]/25 bg-[#0D1017] transition-all hover:border-[#8B5CF6]/55 hover:shadow-[0_14px_34px_-18px_rgba(139,92,246,0.45)]"
    >
      <div
        aria-hidden="true"
        className="h-[2px] w-full bg-gradient-to-r from-[#8B5CF6] via-[#C084FC]/60 to-transparent"
      />

      <div className="flex flex-1 flex-col p-3.5">
        <div className="flex flex-1 gap-3.5">
          <button
            type="button"
            onClick={() => onOpenCampaignDrawer?.(entry)}
            aria-label={`Ver save slots de ${entry.title}`}
            className="group relative self-stretch w-24 min-h-[124px] shrink-0 overflow-hidden rounded-sm border border-white/15 bg-[#06070A] shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
          >
            {entry.coverUrl ? (
              <img
                src={entry.coverUrl}
                alt={entry.title}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <div className="font-pixel flex h-full w-full items-center justify-center text-[9px] text-zinc-500">
                SEM CAPA
              </div>
            )}
          </button>

          <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-hud-mono inline-flex items-center rounded-sm border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#D8B4FE]">
                  ZERADO
                </span>
                <span
                  data-testid={`completed-runs-count-${entry.id}`}
                  className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[#BAE6FD]"
                >
                  <Trophy className="h-2.5 w-2.5 text-[#38BDF8]" />
                  <span>
                    {completionsCount}{" "}
                    {completionsCount === 1 ? "zerada" : "zeradas"}
                  </span>
                </span>
                {hiddenRunsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenCampaignDrawer?.(entry)}
                    className="font-hud-mono inline-flex items-center rounded-sm border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[#E9D5FF] transition-colors hover:border-[#8B5CF6]/80 hover:bg-[#8B5CF6]/30"
                  >
                    +{hiddenRunsCount} mais
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {entry.totalMinutes > 0 && (
                  <span className="font-hud-mono inline-flex items-center gap-1 text-[10px] tabular-nums text-zinc-300">
                    <Clock className="h-3 w-3 text-[#38BDF8]" />
                    {formatDurationCompact(entry.totalMinutes)}
                  </span>
                )}
                {entry.releaseYear > 0 && (
                  <span className="font-hud-mono text-[11px] tabular-nums text-zinc-400">
                    {entry.releaseYear}
                  </span>
                )}
                {onOpenCampaignDrawer && (
                  <button
                    type="button"
                    onClick={() => onOpenCampaignDrawer(entry)}
                    className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-[#8B5CF6]/40 bg-[#8B5CF6]/12 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#E9D5FF] transition-colors hover:border-[#8B5CF6]/70 hover:bg-[#8B5CF6]/25"
                  >
                    <span>Ver campanha</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => onOpenCampaignDrawer?.(entry)}
                className="block w-full text-left focus:outline-none"
              >
                <h3
                  title={entry.title}
                  className="font-pixel truncate text-sm sm:text-base font-bold text-zinc-100 transition-colors hover:text-[#D8B4FE]"
                >
                  {entry.title}
                </h3>
              </button>
              {completedSubtitleParts.length > 0 && (
                <p className="font-hud-mono truncate text-[11px] text-zinc-400">
                  {completedSubtitleParts.join(" • ")}
                </p>
              )}
            </div>

            <div
              data-testid={`completed-runs-list-${entry.id}`}
              className="space-y-1.5 pt-0.5"
            >
              {visibleRuns.map((run, idx) => {
                const tierLabel = COMPLETED_TIER_LABEL[run.completionTier];
                const isLastVisible = idx === visibleRuns.length - 1;
                const runMinutes =
                  run.totalMinutes && run.totalMinutes > 0
                    ? run.totalMinutes
                    : completedRuns.length === 1 && entry.totalMinutes > 0
                      ? entry.totalMinutes
                      : 0;
                return (
                  <div
                    key={run.id}
                    data-testid={`completed-run-item-${run.id}`}
                    className="font-hud-mono flex flex-wrap items-center justify-between gap-1.5 rounded-sm border border-white/[0.07] bg-[#06070A]/85 px-2.5 py-1 text-[10px] text-zinc-200"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-[#38BDF8]">
                        RUN #{idx + 1}
                      </span>
                      <span className="text-zinc-600">•</span>
                      <span className="font-semibold text-white">
                        {run.platform}
                      </span>
                      <span className="text-zinc-600">•</span>
                      <span className="tabular-nums text-[#D8B4FE]">
                        {run.completedYear ?? "Sem ano"}
                      </span>
                      {tierLabel && (
                        <>
                          <span className="text-zinc-600">•</span>
                          <span className="text-zinc-300">{tierLabel}</span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {runMinutes > 0 && (
                        <span className="inline-flex items-center gap-1 tabular-nums text-zinc-300">
                          <Clock className="h-2.5 w-2.5 text-[#38BDF8]" />
                          <span>{formatDurationCompact(runMinutes)}</span>
                        </span>
                      )}
                      {isLastVisible && run.isReplay && (
                        <span className="inline-flex items-center gap-0.5 rounded-sm border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#D8B4FE]">
                          <RotateCcw className="h-2.5 w-2.5" />
                          <span>Replay</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {checkpoint && (
              <p className="flex items-center gap-1.5 truncate border-l-2 border-[#8B5CF6]/60 pl-2 text-[11px] text-zinc-300/90">
                <BookmarkCheck className="h-3 w-3 shrink-0 text-[#8B5CF6]" />
                <span className="truncate">“{checkpoint}”</span>
              </p>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
