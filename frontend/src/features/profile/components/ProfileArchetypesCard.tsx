import { ChevronDown, Compass, Gamepad2 } from "lucide-react";
import type {
  ArchetypeRarity,
  PlayerArchetypeSummary,
  ShelfEntryDto,
} from "../../../shared/api/types";

const ARCHETYPE_RARITY_STYLES: Record<
  ArchetypeRarity,
  {
    label: string;
    badge: string;
  }
> = {
  epico: {
    label: "Épico",
    badge: "border-[#F43F5E]/35 bg-[#F43F5E]/10 text-[#FDA4AF]",
  },
  raro: {
    label: "Raro",
    badge: "border-[#38BDF8]/35 bg-[#38BDF8]/10 text-[#7DD3FC]",
  },
  incomum: {
    label: "Incomum",
    badge: "border-[#10B981]/35 bg-[#10B981]/10 text-[#6EE7B7]",
  },
  comum: {
    label: "Comum",
    badge: "border-[#94A3B8]/30 bg-[#94A3B8]/10 text-[#CBD5E1]",
  },
};

export function resolveArchetypeRarityTone(rarity?: ArchetypeRarity | string) {
  if (rarity && rarity in ARCHETYPE_RARITY_STYLES) {
    return ARCHETYPE_RARITY_STYLES[rarity as ArchetypeRarity];
  }
  return ARCHETYPE_RARITY_STYLES.comum;
}

export interface ProfileArchetypesCardProps {
  archetypes?: PlayerArchetypeSummary | null;
  shelf?: ShelfEntryDto[];
  isOwner?: boolean;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
}

export function ProfileArchetypesCard({
  archetypes,
  shelf,
  isOwner = true,
  onOpenCampaignDrawer,
}: ProfileArchetypesCardProps) {
  const primary = archetypes?.primary ?? null;
  const secondary = archetypes?.secondary.slice(0, 2) ?? [];
  const extras = archetypes?.secondary.slice(2) ?? [];
  const exampleGames = primary?.exampleGames?.slice(0, 4) ?? [];
  const minRequired = archetypes?.minimumCompletedRunsRequired ?? 8;
  const completedCount = archetypes?.completedRunsCount ?? 0;

  return (
    <section
      data-testid="bento-archetypes"
      className="relative flex flex-col gap-4"
    >
      <div className="space-y-0.5">
        <h2 className="font-hud-mono text-xs font-semibold uppercase tracking-wider text-slate-300">
          ARQUÉTIPOS
        </h2>
        {completedCount > 0 && (
          <p className="text-xs text-slate-400">
            {completedCount}{" "}
            {completedCount === 1 ? "jogo analisado" : "jogos analisados"}
          </p>
        )}
      </div>

      {!primary ? (
        <div
          data-testid="bento-archetypes-empty"
          className="flex flex-col items-start justify-center gap-3 border-t border-white/[0.06] pt-4"
        >
          <div className="flex items-center gap-2 text-zinc-300">
            <Compass className="h-4 w-4 shrink-0 text-zinc-400" />
            <span className="font-hud-mono text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Em Calibração
            </span>
          </div>
          <p className="text-sm leading-relaxed text-zinc-300">
            {isOwner
              ? `Zere pelo menos ${minRequired} campanhas para revelar seu arquétipo principal.`
              : `Mínimo de ${minRequired} campanhas zeradas para revelar o arquétipo principal.`}
          </p>
          {archetypes && (
            <div className="w-full max-w-xs space-y-1.5 pt-1">
              <div className="flex items-center justify-between font-hud-mono text-[11px] text-zinc-300 tabular-nums">
                <span>Progresso de calibração</span>
                <span>
                  {completedCount}/{minRequired}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-white/[0.08]">
                <div
                  className="h-full rounded-[2px] bg-[#38BDF8]/70 transition-all"
                  style={{
                    width: `${Math.min(100, Math.round((completedCount / Math.max(1, minRequired)) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {(() => {
            const tone = resolveArchetypeRarityTone(primary.rarity);
            return (
              <div
                data-testid="bento-archetype-primary"
                className="space-y-4"
              >
                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 text-[#A78BFA]">
                    <Compass className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`font-hud-mono inline-flex items-center gap-1 rounded-[2px] border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${tone.badge}`}
                      >
                        <span aria-hidden="true">✦</span>
                        <span>{primary.rarityLabel || tone.label}</span>
                      </span>
                      <h3 className="text-base sm:text-lg font-bold tracking-tight text-white">
                        {primary.label}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-[13px] leading-relaxed text-slate-300">
                      {primary.reason}
                    </p>
                  </div>
                </div>

                {exampleGames.length > 0 && (
                  <div
                    data-testid="bento-archetype-examples"
                    className="grid grid-cols-1 sm:grid-cols-2"
                  >
                    {exampleGames.map((game, index) => {
                      const genres = game.genres?.filter(Boolean).join(" / ");
                      const dividerClasses = [
                        index > 0
                          ? "border-t border-white/[0.08] pt-4 sm:border-t-0 sm:pt-0"
                          : "",
                        index >= 2
                          ? "sm:border-t sm:border-white/[0.08] sm:pt-4"
                          : "",
                        index % 2 === 1
                          ? "sm:border-l sm:border-white/[0.08] sm:pl-5"
                          : "sm:pr-5",
                      ]
                        .filter(Boolean)
                        .join(" ");
                      const matchedEntry = shelf?.find(
                        (item) => item.gameId === game.gameId
                      );
                      const clickable = Boolean(
                        matchedEntry && onOpenCampaignDrawer
                      );

                      const content = (
                        <>
                          {game.coverUrl ? (
                            <img
                              src={game.coverUrl}
                              alt={game.title}
                              className="h-20 w-14 shrink-0 rounded-md object-cover bg-[#0B0F17]"
                            />
                          ) : (
                            <div className="flex h-20 w-14 shrink-0 items-center justify-center rounded-md bg-white/[0.04] text-zinc-500">
                              <Gamepad2 className="h-5 w-5" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1 space-y-1.5 text-left">
                            <p className="text-sm font-semibold text-zinc-100">
                              {game.title}
                            </p>
                            <p className="font-hud-mono text-xs leading-relaxed text-[#A78BFA]">
                              {genres || "Gênero não informado"}
                            </p>
                          </div>
                        </>
                      );

                      if (clickable && matchedEntry) {
                        return (
                          <button
                            key={game.gameId}
                            type="button"
                            onClick={() =>
                              onOpenCampaignDrawer?.(matchedEntry)
                            }
                            className={`flex w-full items-center gap-4 text-left ${dividerClasses}`}
                          >
                            {content}
                          </button>
                        );
                      }

                      return (
                        <div
                          key={game.gameId}
                          className={`flex items-center gap-4 ${dividerClasses}`}
                        >
                          {content}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {secondary.length > 0 && (
            <div
              className={`grid grid-cols-1 gap-6 border-t border-white/[0.06] pt-4 ${
                secondary.length > 1 ? "sm:grid-cols-2" : ""
              }`}
            >
              {secondary.map((tag) => {
                const tone = resolveArchetypeRarityTone(tag.rarity);
                return (
                  <div
                    key={tag.code}
                    data-testid="profile-archetype-secondary"
                    className="space-y-2"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-sans text-xs sm:text-[13px] font-semibold text-zinc-100">
                        {tag.label}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`font-hud-mono inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${tone.badge}`}
                      >
                        {tag.rarityLabel || tone.label}
                      </span>
                    </div>
                    <p className="border-l-2 border-white/[0.12] pl-3 text-xs leading-relaxed text-slate-300">
                      {tag.reason}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {extras.length > 0 && (
            <details className="group border-t border-white/[0.06] pt-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-hud-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-300 hover:text-zinc-100">
                <span>Outros arquétipos qualificados ({extras.length})</span>
                <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
              </summary>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {extras.map((tag) => {
                  const tone = resolveArchetypeRarityTone(tag.rarity);
                  return (
                    <div key={tag.code} className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-sans text-[11px] font-semibold text-zinc-200">
                          {tag.label}
                        </span>
                        <span className="text-slate-600" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={`font-hud-mono inline-flex items-center rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${tone.badge}`}
                        >
                          {tag.rarityLabel || tone.label}
                        </span>
                      </div>
                      <p className="border-l-2 border-white/[0.12] pl-2.5 text-[11px] leading-relaxed text-zinc-300">
                        {tag.reason}
                      </p>
                    </div>
                  );
                })}
              </div>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
