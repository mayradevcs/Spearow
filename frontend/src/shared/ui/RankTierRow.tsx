import { CheckCircle2, Lock } from "lucide-react";
import type { PlayerProgressionSummary } from "../api/types";
import type { RankCatalogItem } from "../constants/ranks";
import { RANK_CATALOG } from "../constants/ranks";

export interface RankTierRowProps {
  rank: RankCatalogItem;
  progression: PlayerProgressionSummary;
}

export function RankTierRow({ rank, progression }: RankTierRowProps) {
  const isCurrent = rank.tier === progression.rankTier;
  const isUnlocked = rank.tier < progression.rankTier;

  const reqChips = [
    {
      label: "Zerados",
      value: rank.requiredRunsLabel,
      met: progression.totalCompletedRuns >= rank.requiredRuns,
    },
    {
      label: "Gêneros",
      value: rank.requiredGenresLabel,
      met: progression.distinctGenres >= rank.requiredGenres,
    },
    {
      label: "Plataformas",
      value: rank.requiredPlatformsLabel,
      met: progression.distinctPlatforms >= rank.requiredPlatforms,
    },
    {
      label: "Platinas",
      value: rank.requiredPlatinumsLabel,
      met: progression.totalPlatinums >= rank.requiredPlatinums,
    },
  ];

  return (
    <div
      data-testid={`rank-tier-row-${rank.tier}`}
      className={`flex flex-col gap-3 rounded-xl border p-3.5 transition-colors sm:flex-row sm:items-center ${
        isCurrent
          ? "border-[#38BDF8]/65 bg-[#38BDF8]/[0.08] hud-glow-cyan"
          : isUnlocked
            ? "border-[#10B981]/30 bg-[#161C2B]"
            : "border-white/[0.08] bg-[#0B0F17]/75"
      }`}
    >
      <div className="flex items-center gap-3.5 sm:min-w-[230px]">
        <img
          src={rank.badgeSrc}
          alt={`Badge ${rank.title}`}
          className={`h-18 w-18 sm:h-20 sm:w-20 shrink-0 object-contain ${
            !isCurrent && !isUnlocked ? "opacity-80" : ""
          }`}
        />

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-hud-mono text-[0.625rem] font-bold text-zinc-400">
              [{String(rank.tier).padStart(2, "0")}/{RANK_CATALOG.length}]
            </span>
            {isCurrent && (
              <span className="font-hud-mono rounded-sm border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-1.5 py-0.5 text-[0.5625rem] font-bold uppercase tracking-wider text-[#7DD3FC]">
                Atual
              </span>
            )}
            {isUnlocked && (
              <span className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-[#10B981]/45 bg-[#10B981]/15 px-1.5 py-0.5 text-[0.5625rem] font-semibold uppercase tracking-wider text-[#6EE7B7]">
                <CheckCircle2 className="h-2.5 w-2.5" />
                <span>Alcançado</span>
              </span>
            )}
            {!isCurrent && !isUnlocked && (
              <span className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-white/10 bg-white/[0.03] px-1.5 py-0.5 text-[0.5625rem] uppercase tracking-wider text-zinc-500">
                <Lock className="h-2.5 w-2.5" />
                <span>Bloqueado</span>
              </span>
            )}
          </div>

          <h5 className="font-pixel mt-0.5 text-base font-bold text-zinc-100">
            {rank.title}
          </h5>
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-xs leading-relaxed text-zinc-300">{rank.summary}</p>

        <div className="flex flex-wrap items-center gap-1.5">
          {reqChips.map((chip) => {
            const showMetHighlight = rank.tier > 1 && chip.met;
            return (
              <span
                key={chip.label}
                className={`font-hud-mono inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[0.625rem] tabular-nums ${
                  showMetHighlight
                    ? "border-[#10B981]/40 bg-[#10B981]/10 text-[#6EE7B7]"
                    : "border-white/[0.08] bg-[#111622] text-zinc-300"
                }`}
              >
                <span className="text-zinc-400">{chip.label}:</span>
                <strong className="font-semibold">{chip.value}</strong>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
