import { SectionTitle } from "./SectionTitle";
import { Compass, Gamepad2 } from "lucide-react";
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
    badge: "bg-[#8B5CF6]/20 text-[#C4B5FD]",
    accent: "border-[#8B5CF6]",
  },
  raro: {
    label: "Raro",
    badge: "bg-[#38BDF8]/15 text-[#7DD3FC]",
    accent: "border-[#38BDF8]",
  },
  incomum: {
    label: "Incomum",
    badge: "bg-[#10B981]/15 text-[#6EE7B7]",
    accent: "border-[#10B981]",
  },
  comum: {
    label: "Comum",
    badge: "bg-[#94A3B8]/15 text-[#CBD5E1]",
    accent: "border-[#94A3B8]",
  },
  inicial: {
    label: "Inicial",
    badge: "bg-white/[0.06] text-slate-400",
    accent: "border-white/30",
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
  const secondary = archetypes?.secondary ?? [];
  const exampleGames = primary?.exampleGames?.slice(0, 4) ?? [];
  const minRequired = archetypes?.minimumCompletedRunsRequired ?? 3;
  const completedCount = archetypes?.completedRunsCount ?? 0;

  return (
    <section
      data-testid="bento-archetypes"
      className="relative flex flex-col gap-4 @min-[50rem]:contents"
    >
      <SectionTitle titulo="Arquétipos" total={completedCount > 0 ? `${completedCount} ${completedCount === 1 ? "campanha zerada" : "campanhas zeradas"}` : undefined} />

      {!primary ? (
        <div
          data-testid="bento-archetypes-empty"
          className="flex flex-col items-start gap-3 @min-[50rem]:col-start-2 @min-[50rem]:row-start-2"
        >
          <div className="flex items-center gap-2 text-slate-400">
            <Compass className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="text-xs font-semibold text-slate-400">
              {archetypes && !archetypes.isCalibrating ? "Sem arquétipo ainda" : "Em calibração"}
            </span>
          </div>
          <p className="text-sm leading-relaxed text-slate-400">
            {archetypes && !archetypes.isCalibrating
              ? "Nenhum padrão forte apareceu nas campanhas zeradas até agora."
              : isOwner
              ? `Escolha um jogo ou franquia favorita para ver um arquétipo inicial, ou zere ${minRequired} campanhas para o definitivo.`
              : `Mínimo de ${minRequired} campanhas zeradas para revelar o arquétipo principal.`}
          </p>
          {archetypes?.isCalibrating && (
            <div className="w-full max-w-xs space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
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
        <div className="flex flex-col gap-4 @min-[50rem]:contents">
          <div
            data-testid="bento-archetype-primary"
            className="@container flex flex-col justify-between gap-4 @min-[50rem]:col-start-2 @min-[50rem]:row-start-2"
          >
            <div className="space-y-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-sm font-hud-mono px-2.5 py-0.5 text-[11px] ${primaryTone.badge}`}
                >
                  <span>{primary.rarityLabel || primaryTone.label}</span>
                </span>
                <h3 className="text-xl font-bold leading-tight text-[#F8FAFC]">
                  {primary.label}
                </h3>
                <p className="text-sm leading-relaxed text-slate-200">
                  {primary.reason}
                </p>
                {primary.rarity === "inicial" && (
                  <p className="text-xs text-slate-400">
                    Vem das escolhas do perfil e muda com {minRequired} campanhas zeradas.
                  </p>
                )}
              </div>

              {exampleGames.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-400">
                    Jogos que definem {isOwner ? "seu" : "este"} arquétipo
                  </h4>
                  <div
                    data-testid="bento-archetype-examples"
                    className="grid grid-cols-2 @min-[36rem]:grid-cols-4 @min-[50rem]/coluna:grid-cols-2"
                  >
                  {exampleGames.map((game) => {
                    const genres = game.genres?.filter(Boolean).join(" / ");
                    const matchedEntry = shelf?.find(
                      (item) => item.gameId === game.gameId
                    );
                    const cellClasses = "flex min-w-0 items-center gap-3 py-2 pr-3";

                    const content = (
                      <>
                        {game.coverUrl ? (
                          <img
                            src={game.coverUrl}
                            alt={game.title}
                            className="h-[72px] w-12 shrink-0 rounded-md bg-[#111622] object-cover @min-[75rem]/coluna:h-[108px] @min-[75rem]/coluna:w-[72px]"
                          />
                        ) : (
                          <div className="flex h-[72px] w-12 shrink-0 items-center justify-center rounded-md bg-white/[0.04] text-slate-400">
                            <Gamepad2 className="h-5 w-5" />
                          </div>
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <p
                            title={game.title}
                            className="line-clamp-2 text-[13px] font-semibold leading-snug text-[#F8FAFC]"
                          >
                            {game.title}
                          </p>
                          <p
                            title={genres}
                            className="line-clamp-2 text-[11px] leading-snug text-slate-400"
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
                          className={`${cellClasses} text-left transition-[filter] hover:brightness-125`}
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
            <div className="grid gap-4 sm:grid-cols-2 @min-[50rem]:col-span-2 @min-[50rem]:row-start-3 @min-[50rem]:mt-2">
              {secondary.map((tag) => {
                const tone = resolveArchetypeRarityTone(tag.rarity);
                return (
                  <div
                    key={tag.code}
                    data-testid="profile-archetype-secondary"
                    className={`space-y-1.5 border-l-2 pl-3 ${tone.accent}`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-sans text-xs sm:text-[13px] font-semibold text-[#F8FAFC]">
                        {tag.label}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`inline-flex items-center rounded-sm font-hud-mono px-2 py-0.5 text-[11px] ${tone.badge}`}
                      >
                        {tag.rarityLabel || tone.label}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-400">
                      {tag.reason}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
