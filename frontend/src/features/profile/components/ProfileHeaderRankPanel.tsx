import type { PlayerProgressionSummary } from "../../../shared/api/types";
import { resolveRankCatalogItem, RANK_CATALOG } from "../../../shared/constants/ranks";

export function ProfileHeaderRankPanel({
  progression,
  onOpenRankModal,
}: {
  progression?: PlayerProgressionSummary | null;
  onOpenRankModal?: () => void;
}) {
  if (!progression) {
    const totalSegments = RANK_CATALOG.length;
    return (
      <div
        data-testid="profile-level-skeleton"
        aria-hidden="true"
        className="flex w-full items-center gap-3.5 animate-pulse"
      >
        <div className="h-16 w-16 shrink-0 rounded-sm bg-white/[0.06]" />
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
          <div className="flex items-center gap-2.5">
            <div className="h-3.5 w-24 rounded bg-white/[0.08]" />
            <div className="h-3.5 w-16 rounded bg-white/[0.06]" />
          </div>
          <div className="flex gap-1.5">
            {Array.from({ length: totalSegments }, (_, index) => (
              <span
                key={index}
                className="h-2 flex-1 rounded-[2px] bg-[#1E2536]"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const currentRank = resolveRankCatalogItem(progression.rankTier);
  const totalSegments = Math.max(1, progression.maxRankTier || RANK_CATALOG.length);
  const filledSegments = Math.min(totalSegments, Math.max(0, currentRank.tier));

  const content = (
    <>
      <img
        src={currentRank.badgeSrc}
        alt={`Badge nível ${currentRank.title}`}
        data-testid="profile-level-badge"
        className="h-16 w-16 shrink-0 object-contain"
      />

      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 text-left">
        <div className="flex items-center gap-2.5 text-[0.8125rem] leading-none">
          <span className="truncate text-sm font-semibold text-white">
            {currentRank.title}
          </span>
          <span className="text-slate-500" aria-hidden="true">
            ·
          </span>
          <span className="shrink-0 font-medium tabular-nums text-[#7DD3FC]">
            Nível {currentRank.tier}/{totalSegments}
          </span>
        </div>

        <div
          data-testid="profile-xp-bar"
          className="flex gap-1"
          aria-label={`Progresso de patente: nível ${currentRank.tier} de ${totalSegments}`}
        >
          {Array.from({ length: totalSegments }, (_, index) => (
            <span
              key={index}
              data-testid={index === 0 ? "profile-xp-bar-fill" : undefined}
              className={`h-2 flex-1 rounded-[2px] ${
                index < filledSegments ? "bg-[#8B5CF6]" : "bg-[#1E2536]"
              }`}
            />
          ))}
        </div>
      </div>
    </>
  );

  return (
    <div data-testid="profile-level-card">
      {onOpenRankModal ? (
        <button
          type="button"
          onClick={onOpenRankModal}
          aria-label="Ver todos os níveis de patente"
          className="flex w-full items-center gap-3.5 transition-opacity hover:opacity-85"
        >
          {content}
        </button>
      ) : (
        <div className="flex w-full items-center gap-3.5">{content}</div>
      )}
    </div>
  );
}
