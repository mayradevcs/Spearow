import type { PlayerProgressionSummary } from "../api/types";
import type { RankCatalogItem } from "../constants/ranks";

export interface RankTierRowProps {
  rank: RankCatalogItem;
  progression: PlayerProgressionSummary;
}

export function RankTierRow({ rank, progression }: RankTierRowProps) {
  const isCurrent = rank.tier === progression.rankTier;
  const isUnlocked = rank.tier < progression.rankTier;
  const isLocked = !isCurrent && !isUnlocked;

  const requirements = [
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
      className={`flex flex-col gap-3 py-4 transition-colors sm:flex-row sm:items-center sm:justify-between sm:gap-6 ${
        isCurrent
          ? "-mx-5 border-l-2 border-[#8B5CF6] bg-[#8B5CF6]/[0.08] px-5 sm:-mx-6 sm:px-6"
          : ""
      }`}
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <img
          src={rank.badgeSrc}
          alt={`Badge ${rank.title}`}
          className={`h-12 w-12 shrink-0 object-contain ${
            isLocked ? "opacity-50 grayscale-[35%]" : ""
          }`}
        />

        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <span
              className={`font-hud-mono text-xs font-semibold tabular-nums ${
                isLocked ? "text-slate-400" : "text-[#7DD3FC]"
              }`}
            >
              Nível {rank.tier}
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <h5
              className={`truncate text-sm font-semibold ${
                isLocked ? "text-slate-200" : "text-[#F8FAFC]"
              }`}
            >
              {rank.title}
            </h5>
            {isCurrent && (
              <span className="font-hud-mono text-[0.6875rem] font-medium text-[#C4B5FD]">
                · atual
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-400">{rank.summary}</p>
        </div>
      </div>

      <dl className="grid shrink-0 grid-cols-4 gap-4 pl-[62px] sm:gap-5 sm:pl-0">
        {requirements.map((req) => {
          const met = rank.tier > 1 && req.met;
          return (
            <div key={req.label} className="min-w-[60px] sm:text-right">
              <dt className="text-[0.6875rem] text-slate-400">{req.label}</dt>
              <dd
                className={`font-hud-mono mt-0.5 text-base font-bold tabular-nums leading-tight ${
                  met ? "text-[#6EE7B7]" : "text-[#F8FAFC]"
                }`}
              >
                {req.value}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
