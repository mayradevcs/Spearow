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
    accent: string;
  }
> = {
  epico: {
    label: "Épico",
    badge: "border-[#8B5CF6]/45 bg-[#8B5CF6]/15 text-[#C4B5FD]",
    accent: "border-[#8B5CF6]",
  },
  raro: {
    label: "Raro",
    badge: "border-[#38BDF8]/35 bg-[#38BDF8]/10 text-[#7DD3FC]",
    accent: "border-[#38BDF8]",
  },
  incomum: {
    label: "Incomum",
    badge: "border-[#10B981]/35 bg-[#10B981]/10 text-[#6EE7B7]",
    accent: "border-[#10B981]",
  },
  comum: {
    label: "Comum",
    badge: "border-[#94A3B8]/30 bg-[#94A3B8]/10 text-[#CBD5E1]",
    accent: "border-[#94A3B8]",
  },
};

function resolveArchetypeRarityTone(rarity?: ArchetypeRarity | string) {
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
  const primaryTone = resolveArchetypeRarityTone(primary?.rarity);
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
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#8B5CF6]/60 pb-2">
        <h2 className="text-sm font-semibold text-white">
          Arquétipos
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
          className="flex flex-col items-start justify-center gap-3"
        >
          <div className="flex items-center gap-2 text-zinc-300">
            <Compass className="h-4 w-4 shrink-0 text-zinc-400" />
            <span className="text-xs font-semibold text-zinc-300">
              Em calibração
            </span>
          </div>
          <p className="text-sm leading-relaxed text-zinc-300">
            {isOwner
              ? `Zere pelo menos ${minRequired} campanhas para revelar seu arquétipo principal.`
              : `Mínimo de ${minRequired} campanhas zeradas para revelar o arquétipo principal.`}
          </p>
          {archetypes && (
            <div className="w-full max-w-xs space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-[11px] text-zinc-300 tabular-nums">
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
        <div className="flex flex-col gap-4">
          <div
            data-testid="bento-archetype-primary"
            className="space-y-4"
          >
            <div className="space-y-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-sm border px-2.5 py-0.5 text-[11px] font-semibold ${primaryTone.badge}`}
                >
                  <span>{primary.rarityLabel || primaryTone.label}</span>
                </span>
                <h3 className="text-xl font-bold leading-tight text-white">
                  {primary.label}
                </h3>
                <p className="text-sm leading-relaxed text-slate-200">
                  {primary.reason}
                </p>
              </div>

              {exampleGames.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-400">
                    Jogos que definem {isOwner ? "seu" : "este"} arquétipo
                  </h4>
                  <div
                    data-testid="bento-archetype-examples"
                    className="grid grid-cols-2"
                  >
                  {exampleGames.map((game, index) => {
                    const genres = game.genres?.filter(Boolean).join(" / ");
                    const matchedEntry = shelf?.find(
                      (item) => item.gameId === game.gameId
                    );
                    const cellClasses = `flex min-w-0 items-center gap-3 border-white/[0.12] py-3 ${
                      index % 2 === 0 ? "pr-3" : "border-l pl-3"
                    } ${index >= 2 ? "border-t" : ""}`;

                    const content = (
                      <>
                        {game.coverUrl ? (
                          <img
                            src={game.coverUrl}
                            alt={game.title}
                            className="h-16 w-12 shrink-0 rounded-sm bg-[#0B0F17] object-cover"
                          />
                        ) : (
                          <div className="flex h-16 w-12 shrink-0 items-center justify-center rounded-sm bg-white/[0.04] text-zinc-500">
                            <Gamepad2 className="h-5 w-5" />
                          </div>
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <p
                            title={game.title}
                            className="line-clamp-2 text-[13px] font-semibold leading-snug text-white"
                          >
                            {game.title}
                          </p>
                          <p
                            title={genres}
                            className="line-clamp-2 text-[11px] leading-snug text-[#C4B5FD]"
                          >
                            {genres || "Gênero não informado"}
                          </p>
                        </div>
                      </>
                    );

                    if (matchedEntry && onOpenCampaignDrawer) {
                      return (
                        <button
                          key={game.gameId}
                          type="button"
                          onClick={() => onOpenCampaignDrawer(matchedEntry)}
                          className={`${cellClasses} text-left transition-colors hover:bg-white/[0.04]`}
                        >
                          {content}
                        </button>
                      );
                    }

                    return (
                      <div key={game.gameId} className={cellClasses}>
                        {content}
                      </div>
                    );
                  })}
                  </div>
                </div>
              )}
          </div>

          {secondary.length > 0 && (
            <div className="space-y-4">
              {secondary.map((tag) => {
                const tone = resolveArchetypeRarityTone(tag.rarity);
                return (
                  <div
                    key={tag.code}
                    data-testid="profile-archetype-secondary"
                    className={`space-y-1.5 border-l-2 pl-3 ${tone.accent}`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-sans text-xs sm:text-[13px] font-semibold text-zinc-100">
                        {tag.label}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[10px] font-semibold ${tone.badge}`}
                      >
                        {tag.rarityLabel || tone.label}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-300">
                      {tag.reason}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {extras.length > 0 && (
            <details className="group border-t border-white/[0.06] pt-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[11px] font-semibold text-zinc-300 hover:text-zinc-100">
                <span>Outros arquétipos qualificados ({extras.length})</span>
                <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
              </summary>
              <div className="mt-3 space-y-4 pt-1">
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
                          className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[9px] font-semibold ${tone.badge}`}
                        >
                          {tag.rarityLabel || tone.label}
                        </span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-zinc-300">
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
