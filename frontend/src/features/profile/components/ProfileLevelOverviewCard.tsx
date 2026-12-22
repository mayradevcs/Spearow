import { ArrowRight, Award, CheckCircle2 } from "lucide-react";
import type { PlayerProgressionSummary } from "../../../shared/api/types";
import { resolveRankCatalogItem } from "../../../shared/constants/ranks";
import {
  computeRankProgressRatio,
  formatXp,
} from "../../../shared/lib/rankProgression";

export interface ProfileLevelOverviewCardProps {
  progression: PlayerProgressionSummary | null;
  onOpenRankModal?: () => void;
}

export function ProfileLevelOverviewCard({
  progression,
  onOpenRankModal,
}: ProfileLevelOverviewCardProps) {
  if (!progression) {
    return (
      <section
        data-testid="bento-level-overview"
        aria-hidden="true"
        className="lg:col-span-12 border-t border-white/[0.06] pt-6"
      >
        <div className="flex flex-col gap-4 animate-pulse">
          <div className="flex items-center justify-between gap-2">
            <div className="h-3.5 w-32 rounded bg-white/[0.06]" />
            <div className="h-3 w-36 rounded bg-white/[0.05]" />
          </div>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 shrink-0 rounded-md bg-white/[0.06] sm:h-18 sm:w-18" />
              <div className="space-y-2.5">
                <div className="h-5 w-44 rounded bg-white/[0.08]" />
                <div className="h-3.5 w-72 max-w-full rounded bg-white/[0.05]" />
                <div className="h-1 w-64 max-w-full rounded-full bg-white/[0.06]" />
              </div>
            </div>
            <div className="grid shrink-0 grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="border-l-2 border-white/10 pl-3 py-0.5 space-y-1.5">
                  <div className="h-2.5 w-16 rounded bg-white/[0.05]" />
                  <div className="h-4 w-12 rounded bg-white/[0.08]" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  const currentRank = resolveRankCatalogItem(progression.rankTier);
  const formattedXp = formatXp(progression.totalXp);
  const xpProgressPct = Math.round(
    computeRankProgressRatio(progression) * 100
  );
  const nextRank = progression.nextRank ?? null;

  const requirementChips = nextRank
    ? [
        {
          label: "Zerados",
          current: progression.totalCompletedRuns,
          target: nextRank.requiredRuns,
        },
        {
          label: "Gêneros",
          current: progression.distinctGenres,
          target: nextRank.requiredGenres,
        },
        {
          label: "Plataformas",
          current: progression.distinctPlatforms,
          target: nextRank.requiredPlatforms,
        },
        {
          label: "Platinas",
          current: progression.totalPlatinums,
          target: nextRank.requiredPlatinums,
        },
      ]
    : [];

  return (
    <section
      data-testid="bento-level-overview"
      className="lg:col-span-12 border-t border-white/[0.06] pt-6"
    >
      <button
        type="button"
        onClick={() => onOpenRankModal?.()}
        data-testid="bento-level-trigger"
        className="group/bento-rank flex w-full flex-col gap-4 rounded-sm text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-hud-mono text-xs font-semibold uppercase tracking-wider text-slate-300">
              Sobre a Patente
            </span>
          </div>

          <span className="font-hud-mono inline-flex items-center gap-1 text-[11px] text-zinc-300 transition-colors group-hover/bento-rank:text-[#38BDF8]">
            <span>Ver todos os 11 níveis</span>
            <ArrowRight className="h-3 w-3 transition-transform group-hover/bento-rank:translate-x-0.5" />
          </span>
        </div>

        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-1 items-start gap-4 sm:items-center">
            <img
              src={currentRank.badgeSrc}
              alt={`Badge ${currentRank.title}`}
              className="h-16 w-16 shrink-0 object-contain sm:h-18 sm:w-18"
            />

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h2 className="font-pixel text-lg sm:text-xl font-bold leading-none text-white">
                  {currentRank.title}
                </h2>
                <span className="font-hud-mono text-xs font-semibold uppercase tracking-wider text-[#38BDF8]">
                  NÍVEL {currentRank.tier}
                </span>
                <span className="font-hud-mono text-xs text-slate-500" aria-hidden="true">
                  ·
                </span>
                <span className="font-hud-mono text-xs font-medium tabular-nums text-slate-400">
                  {formattedXp} XP
                </span>
              </div>

              <p className="text-sm leading-relaxed text-slate-300">
                {currentRank.summary}
              </p>

              <div className="max-w-md space-y-1.5 pt-0.5">
                <div className="flex items-center justify-between gap-4 font-hud-mono text-[11px] text-slate-400">
                  <span>
                    {progression.nextRankTitle
                      ? `Próximo nível: ${progression.nextRankTitle}`
                      : "Evolução máxima alcançada"}
                  </span>
                  <span>Clique para ver todas as badges</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className="h-full rounded-full bg-[#8B5CF6] transition-all duration-300"
                    style={{ width: `${xpProgressPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {nextRank ? (
            <div className="grid shrink-0 grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
              {requirementChips.map((req) => {
                const met = req.current >= req.target;
                return (
                  <div
                    key={req.label}
                    className={`border-l-2 pl-3 py-0.5 ${
                      met ? "border-[#38BDF8]" : "border-white/15"
                    }`}
                  >
                    <p className="font-hud-mono text-[10px] uppercase tracking-wider text-slate-400">
                      {req.label}
                    </p>
                    <p className="font-hud-mono text-sm font-bold tabular-nums text-zinc-100">
                      {req.current}/{req.target}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="font-hud-mono inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#10B981]/35 bg-[#10B981]/10 px-3 py-1.5 text-xs font-semibold text-[#6EE7B7]">
              <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
              <span>Topo absoluto // Fearow</span>
            </div>
          )}
        </div>
      </button>
    </section>
  );
}
