import { Compass } from "lucide-react";
import type {
  PlayerArchetypeSummary,
  PlayerProgressionSummary,
} from "../../../shared/api/types";
import { resolveRankCatalogItem } from "../../../shared/constants/ranks";
import { DEFAULT_PROGRESSION } from "../../../shared/lib/rankProgression";
import { resolveArchetypeRarityTone } from "./ProfileArchetypesCard";

export interface ProfileHeaderStats {
  playingCount: number;
  completedCount: number;
  totalMinutes: number;
  totalSessions: number;
}

const SEGMENT_FILLED_COLORS = [
  "bg-[#8B5CF6]",
  "bg-[#8167F6]",
  "bg-[#7674F6]",
  "bg-[#6C82F7]",
  "bg-[#6190F7]",
  "bg-[#579DF7]",
  "bg-[#4DA9F8]",
  "bg-[#44B2F8]",
  "bg-[#3DB8F8]",
  "bg-[#38BDF8]",
  "bg-[#38BDF8]",
];

export function ProfileHeaderRankPanel({
  progression,
}: {
  progression?: PlayerProgressionSummary | null;
}) {
  const effectiveProgression = progression ?? DEFAULT_PROGRESSION;
  const currentRank = resolveRankCatalogItem(effectiveProgression.rankTier);
  const totalSegments = Math.max(1, effectiveProgression.maxRankTier || 11);
  const filledSegments = Math.min(totalSegments, Math.max(0, currentRank.tier));

  return (
    <div
      data-testid="profile-level-card"
      className="flex min-w-[250px] items-center gap-3.5"
    >
      <img
        src={currentRank.badgeSrc}
        alt={`Badge nível ${currentRank.title}`}
        data-testid="profile-level-badge"
        className="h-11 w-11 shrink-0 object-contain"
      />

      <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
        <div className="font-hud-mono flex items-center justify-between gap-2.5 text-[13px] leading-none">
          <span className="truncate font-semibold uppercase tracking-wider text-slate-200">
            {currentRank.title}
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="shrink-0 tabular-nums text-slate-400">
            NÍVEL {currentRank.tier}/{totalSegments}
          </span>
        </div>

        <div
          data-testid="profile-xp-bar"
          className="flex gap-1.5"
          aria-label={`Progresso de patente: nível ${currentRank.tier} de ${totalSegments}`}
        >
          {Array.from({ length: totalSegments }, (_, index) => {
            const isFilled = index < filledSegments;
            const colorClass = isFilled
              ? (SEGMENT_FILLED_COLORS[index] ?? "bg-[#38BDF8]")
              : "bg-white/10";
            return (
              <span
                key={index}
                data-testid={index === 0 ? "profile-xp-bar-fill" : undefined}
                className={`h-2 flex-1 rounded-[3px] ${colorClass}`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ProfileHeaderPrimaryArchetype({
  archetypes,
}: {
  archetypes?: PlayerArchetypeSummary | null;
}) {
  if (!archetypes) {
    return null;
  }

  if (archetypes.primary) {
    const tone = resolveArchetypeRarityTone(archetypes.primary.rarity);

    return (
      <span
        data-testid="profile-archetype-primary"
        title={archetypes.primary.reason}
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone.badge}`}
      >
        <Compass className="h-3.5 w-3.5 shrink-0" />
        <span>
          <span className="uppercase">ARQUÉTIPO:</span>{" "}
          {archetypes.primary.label}
        </span>
      </span>
    );
  }

  if (archetypes.isCalibrating) {
    const calibratingReason = `Complete pelo menos ${archetypes.minimumCompletedRunsRequired} campanhas para calibrar seus arquétipos (${archetypes.completedRunsCount}/${archetypes.minimumCompletedRunsRequired}).`;

    return (
      <span
        data-testid="profile-archetype-calibrating"
        title={calibratingReason}
        className="font-hud-mono inline-flex items-center rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-slate-400"
      >
        Em Calibração ({archetypes.completedRunsCount}/
        {archetypes.minimumCompletedRunsRequired})
      </span>
    );
  }

  return null;
}
