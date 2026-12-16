import { Award, CheckCircle2, CircleDot, Zap } from "lucide-react";
import type { PlayerProgressionSummary } from "../../../shared/api/types";

export interface RankProgressionHudProps {
  progression: PlayerProgressionSummary;
}

interface RequirementBadge {
  key: string;
  label: string;
  current: number;
  target: number;
}

export function RankProgressionHud({ progression }: RankProgressionHudProps) {
  const formattedXp = new Intl.NumberFormat("pt-BR").format(
    progression.totalXp
  );
  const nextRank = progression.nextRank ?? null;

  const requirements: RequirementBadge[] = nextRank
    ? [
        {
          key: "runs",
          label: "Zeradas",
          current: progression.totalCompletedRuns,
          target: nextRank.requiredRuns,
        },
        {
          key: "genres",
          label: "Gêneros",
          current: progression.distinctGenres,
          target: nextRank.requiredGenres,
        },
        {
          key: "platforms",
          label: "Plataformas",
          current: progression.distinctPlatforms,
          target: nextRank.requiredPlatforms,
        },
        {
          key: "platinums",
          label: "100%",
          current: progression.totalPlatinums,
          target: nextRank.requiredPlatinums,
        },
      ]
    : [];

  return (
    <section
      aria-label="Patente e progressão do jogador"
      data-testid="rank-progression-hud"
      className="hud-panel rounded-sm border border-white/[0.08] border-l-2 border-l-[#38BDF8] bg-[#0D1017]/95 px-4 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#38BDF8]/40 bg-[#38BDF8]/12 px-2 py-0.5 font-hud-mono text-[11px] font-semibold uppercase tracking-wider text-[#7DD3FC]">
            <Award className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>
              PATENTE [{progression.rankTier}/{progression.maxRankTier}] //{" "}
              {progression.rankTitle.toUpperCase()}
            </span>
          </span>

          <div className="font-hud-mono flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-zinc-300 tabular-nums">
            <span>
              Zeradas:{" "}
              <strong className="text-white">
                {progression.totalCompletedRuns}
              </strong>
              {progression.totalReplays > 0 && (
                <span className="ml-1 text-[#C084FC]">
                  • {progression.totalReplays} replays
                </span>
              )}
            </span>
            <span className="text-zinc-600">•</span>
            <span>
              Gêneros:{" "}
              <strong className="text-white">
                {progression.distinctGenres}
              </strong>
            </span>
            <span className="text-zinc-600">•</span>
            <span>
              Plataformas:{" "}
              <strong className="text-white">
                {progression.distinctPlatforms}
              </strong>
            </span>
            <span className="text-zinc-600">•</span>
            <span>
              100%:{" "}
              <strong className="text-white">
                {progression.totalPlatinums}
              </strong>
            </span>
          </div>
        </div>

        <div className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-2.5 py-1 text-xs font-bold tabular-nums text-[#E9D5FF]">
          <Zap className="h-3.5 w-3.5 text-[#C084FC]" />
          <span>{formattedXp} XP</span>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
        {nextRank ? (
          <>
            <span className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
              PRÓXIMA PATENTE:{" "}
              <strong className="text-zinc-200">
                {progression.nextRankTitle?.toUpperCase() ?? "PRÓXIMO TIER"}
              </strong>
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {requirements.map((req) => {
                const met = req.current >= req.target;
                return (
                  <span
                    key={req.key}
                    className={`font-hud-mono inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[10px] font-medium tabular-nums ${
                      met
                        ? "border-[#10B981]/50 bg-[#10B981]/15 text-[#6EE7B7]"
                        : "border-[#F59E0B]/35 bg-[#F59E0B]/10 text-[#FCD34D]"
                    }`}
                  >
                    {met ? (
                      <CheckCircle2 className="h-3 w-3 text-[#10B981]" />
                    ) : (
                      <CircleDot className="h-3 w-3 text-[#F59E0B]" />
                    )}
                    <span>
                      {req.label} {req.current}/{req.target}
                    </span>
                  </span>
                );
              })}
            </div>
          </>
        ) : (
          <span className="font-hud-mono inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6EE7B7]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
            <span>
              EVOLUÇÃO MÁXIMA ALCANÇADA //{" "}
              {progression.rankTitle.toUpperCase()}
            </span>
          </span>
        )}
      </div>
    </section>
  );
}
