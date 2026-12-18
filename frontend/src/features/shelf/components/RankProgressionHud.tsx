import { Link } from "react-router";
import { ArrowRight, Award, CheckCircle2, Zap } from "lucide-react";
import type { PlayerProgressionSummary } from "../../../shared/api/types";

export interface RankProgressionHudProps {
  progression: PlayerProgressionSummary;
}

export function RankProgressionHud({ progression }: RankProgressionHudProps) {
  const formattedXp = new Intl.NumberFormat("pt-BR").format(
    progression.totalXp
  );
  const nextRank = progression.nextRank ?? null;

  const missingPillars: string[] = [];
  if (nextRank) {
    const missingRuns = Math.max(
      0,
      nextRank.requiredRuns - progression.totalCompletedRuns
    );
    const missingGenres = Math.max(
      0,
      nextRank.requiredGenres - progression.distinctGenres
    );
    const missingPlatforms = Math.max(
      0,
      nextRank.requiredPlatforms - progression.distinctPlatforms
    );
    const missingPlatinums = Math.max(
      0,
      nextRank.requiredPlatinums - progression.totalPlatinums
    );

    if (missingPlatinums > 0) {
      missingPillars.push(`${missingPlatinums}× 100%`);
    }
    if (missingRuns > 0) {
      missingPillars.push(
        `${missingRuns} ${missingRuns === 1 ? "zerado" : "zerados"}`
      );
    }
    if (missingPlatforms > 0) {
      missingPillars.push(
        `${missingPlatforms} ${missingPlatforms === 1 ? "plataforma" : "plataformas"}`
      );
    }
    if (missingGenres > 0) {
      missingPillars.push(
        `${missingGenres} ${missingGenres === 1 ? "gênero" : "gêneros"}`
      );
    }
  }

  const missingSummary =
    missingPillars.length > 0
      ? `Falta ${missingPillars.slice(0, 2).join(" · ")}`
      : "Requisitos atingidos";

  return (
    <section
      aria-label="Patente e progressão do jogador"
      data-testid="rank-progression-hud"
      className="rounded-lg border border-white/10 border-l-2 border-l-[#38BDF8] bg-[#111622] px-4 py-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#38BDF8]/40 bg-[#38BDF8]/12 px-2 py-0.5 font-hud-mono text-[11px] font-semibold uppercase tracking-wider text-[#7DD3FC]">
            <Award className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>
              PATENTE [{progression.rankTier}/{progression.maxRankTier}] //{" "}
              {progression.rankTitle.toUpperCase()}
            </span>
          </span>

          <span className="font-hud-mono inline-flex items-center gap-1 text-xs font-bold tabular-nums text-[#E9D5FF]">
            <Zap className="h-3 w-3 text-[#C084FC]" />
            <span>{formattedXp} XP</span>
          </span>

          {nextRank ? (
            <span className="font-hud-mono text-[11px] text-zinc-400 truncate">
              <span className="text-zinc-600 mr-2">•</span>
              Próxima:{" "}
              <strong className="text-zinc-200">
                {progression.nextRankTitle ?? "Próximo Tier"}
              </strong>{" "}
              <span className="text-[#FCD34D]">· {missingSummary}</span>
            </span>
          ) : (
            <span className="font-hud-mono inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#6EE7B7]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
              <span>
                EVOLUÇÃO MÁXIMA ALCANÇADA //{" "}
                {progression.rankTitle.toUpperCase()}
              </span>
            </span>
          )}
        </div>

        <Link
          to="/perfil"
          className="font-hud-mono inline-flex shrink-0 items-center gap-1 text-[11px] text-zinc-400 transition-colors hover:text-[#38BDF8]"
        >
          <span>Ver detalhes no Perfil</span>
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </section>
  );
}
