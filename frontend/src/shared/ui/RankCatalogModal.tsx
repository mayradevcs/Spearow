import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import type { PlayerProgressionSummary } from "../api/types";
import { RANK_CATALOG, resolveRankCatalogItem } from "../constants/ranks";
import { computeRankProgressRatio, formatXp } from "../lib/rankProgression";
import { RankTierRow } from "./RankTierRow";

export interface RankCatalogModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  progression: PlayerProgressionSummary;
}

export function RankCatalogModal({
  open,
  onOpenChange,
  progression,
}: RankCatalogModalProps) {
  const currentRank = resolveRankCatalogItem(progression.rankTier);
  const formattedXp = formatXp(progression.totalXp);
  const totalSegments = Math.max(1, progression.maxRankTier || RANK_CATALOG.length);
  const filledSegments = Math.min(totalSegments, Math.max(0, currentRank.tier));
  const nextRatio = computeRankProgressRatio(progression);
  const nextRank = progression.nextRank ?? null;

  const counters = [
    {
      label: "Zerados",
      value: progression.totalCompletedRuns,
      target: nextRank?.requiredRuns ?? null,
    },
    {
      label: "Gêneros",
      value: progression.distinctGenres,
      target: nextRank?.requiredGenres ?? null,
    },
    {
      label: "Plataformas",
      value: progression.distinctPlatforms,
      target: nextRank?.requiredPlatforms ?? null,
    },
    {
      label: "Platinas",
      value: progression.totalPlatinums,
      target: nextRank?.requiredPlatinums ?? null,
    },
  ];

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-50 bg-black/80"
              />
            </Dialog.Overlay>

            <Dialog.Content asChild>
              <motion.div
                initial={{ opacity: 0, scale: 0.97, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: 8 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                data-testid="profile-rank-modal"
                className="fixed left-1/2 top-1/2 z-50 flex max-h-[86vh] w-[calc(100vw-1.5rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-md border border-white/[0.12] bg-[#0D1017] focus:outline-none"
              >
                <div className="flex shrink-0 items-center justify-between gap-4 border-b border-white/[0.08] bg-[#06070A]/90 px-5 py-3.5 sm:px-6">
                  <div>
                    <Dialog.Title className="text-base font-bold text-[#F8FAFC]">
                      Níveis &amp; Patentes
                    </Dialog.Title>
                    <Dialog.Description className="mt-0.5 text-xs text-slate-400">
                      Cada patente considera jogos zerados, gêneros, plataformas e platinas.
                    </Dialog.Description>
                  </div>

                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Fechar janela de níveis"
                      className="rounded-sm border border-white/[0.1] bg-[#0D1017] p-1.5 text-zinc-400 transition-colors hover:border-[#8B5CF6]/50 hover:text-zinc-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </Dialog.Close>
                </div>

                <div
                  className="flex-1 overflow-y-auto px-5 py-5 sm:px-6"
                  style={{ scrollbarColor: "#3f3f46 transparent" }}
                >
                  <section className="linha-some flex flex-col gap-5 pb-6 sm:flex-row sm:items-center">
                    <img
                      src={currentRank.badgeSrc}
                      alt={`Badge ${currentRank.title}`}
                      className="h-20 w-20 shrink-0 object-contain"
                    />

                    <div className="min-w-0 flex-1 space-y-3.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-2.5">
                          <h3 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
                            {currentRank.title}
                          </h3>
                          <span className="text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-hud-mono text-xs font-medium tabular-nums text-[#7DD3FC]">
                            Nível {currentRank.tier}
                          </span>
                        </div>
                        <span className="font-hud-mono text-xs font-semibold tabular-nums text-[#C4B5FD]">
                          {formattedXp} XP
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div
                          className="flex gap-1"
                          aria-label={`Progresso de patente: nível ${currentRank.tier} de ${totalSegments}`}
                        >
                          {Array.from({ length: totalSegments }, (_, index) => {
                            const isFilled = index < filledSegments;
                            const isNext = index === filledSegments && nextRank !== null;
                            return (
                              <span
                                key={index}
                                className="relative h-2 flex-1 overflow-hidden rounded-[2px] bg-[#1E2536]"
                              >
                                {isFilled ? (
                                  <span className="block h-full w-full bg-[#8B5CF6]" />
                                ) : isNext ? (
                                  <span
                                    className="block h-full bg-[#8B5CF6]/55 transition-all duration-300"
                                    style={{ width: `${Math.round(nextRatio * 100)}%` }}
                                  />
                                ) : null}
                              </span>
                            );
                          })}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                          <span>{currentRank.summary}</span>
                          <span className="font-hud-mono shrink-0 text-[0.6875rem] text-slate-400">
                            {progression.nextRankTitle
                              ? `Próximo: ${progression.nextRankTitle}`
                              : "Patente máxima alcançada"}
                          </span>
                        </div>
                      </div>

                      <dl className="grid grid-cols-2 gap-x-6 gap-y-2.5 pt-1 sm:grid-cols-4">
                        {counters.map((counter) => {
                          const metNext =
                            counter.target !== null &&
                            counter.target > 0 &&
                            counter.value >= counter.target;
                          return (
                            <div key={counter.label} className="min-w-0">
                              <dt className="text-[0.6875rem] text-slate-400">
                                {counter.label}
                              </dt>
                              <dd className="font-hud-mono mt-0.5 flex items-baseline gap-1 text-xl font-medium tabular-nums">
                                <span
                                  className={
                                    metNext ? "text-[#6EE7B7]" : "text-[#F8FAFC]"
                                  }
                                >
                                  {counter.value}
                                </span>
                                {counter.target !== null && (
                                  <span className="text-xs font-normal text-slate-500">
                                    /{counter.target}
                                  </span>
                                )}
                              </dd>
                            </div>
                          );
                        })}
                      </dl>
                    </div>
                  </section>

                  <section className="pt-5">
                    <div className="linha-some flex flex-wrap items-baseline justify-between gap-2 pb-2">
                      <h4 className="font-hud-mono flex items-baseline gap-2.5 border-l-4 border-[#8B5CF6] pl-3 text-sm font-medium text-[#F8FAFC]">
                        <span>Todos os níveis</span>
                        <span className="text-xs font-normal text-slate-400">
                          {RANK_CATALOG.length} patentes
                        </span>
                      </h4>
                      <span className="font-hud-mono text-[0.6875rem] text-slate-500">
                        Noob → Fearow
                      </span>
                    </div>

                    <div className="divide-y divide-white/[0.06] pt-1">
                      {RANK_CATALOG.map((rank) => (
                        <RankTierRow
                          key={rank.tier}
                          rank={rank}
                          progression={progression}
                        />
                      ))}
                    </div>

                    <p className="mt-4 border-t border-white/[0.07] pt-3.5 text-[0.6875rem] leading-relaxed text-slate-500">
                      Cada patente exige cumprir simultaneamente zerados, gêneros distintos, plataformas e platinas. O XP soma duração da campanha, estilo de conclusão e replays (DLCs somam XP extra e remasters de jogos já zerados valem metade).
                    </p>
                  </section>
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
