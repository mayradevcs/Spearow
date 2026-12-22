import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import { Trophy, X, Zap } from "lucide-react";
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
  const progressPct = Math.round(computeRankProgressRatio(progression) * 100);

  const counters = [
    { label: "Zerados", value: progression.totalCompletedRuns },
    { label: "Gêneros", value: progression.distinctGenres },
    { label: "Plataformas", value: progression.distinctPlatforms },
    { label: "Platinas", value: progression.totalPlatinums },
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
                className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm"
              />
            </Dialog.Overlay>

            <Dialog.Content asChild>
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 10 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                data-testid="profile-rank-modal"
                className="fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100vw-1.5rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-white/10 bg-[#111622] shadow-2xl focus:outline-none"
              >
                <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] bg-[#0B0F17]/90 px-5 py-4 sm:px-6">
                  <div>
                    <p className="font-hud-mono text-[10px] uppercase tracking-widest text-[#38BDF8]">
                      [ PROGRESSÃO // SISTEMA DE NÍVEIS ]
                    </p>
                    <Dialog.Title className="mt-1 text-xl font-bold text-zinc-100">
                      Níveis &amp; Badges do Spearow
                    </Dialog.Title>
                    <Dialog.Description className="mt-0.5 text-xs text-zinc-400">
                      Suba de patente zerando campanhas, variando gêneros e
                      plataformas e fechando jogos em completude máxima.
                    </Dialog.Description>
                  </div>

                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Fechar janela de níveis"
                      className="rounded-lg border border-white/10 bg-[#161C2B] p-1.5 text-zinc-400 transition-colors hover:border-white/25 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </Dialog.Close>
                </div>

                <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
                  <section className="relative overflow-hidden rounded-xl border border-[#38BDF8]/30 bg-[#161C2B] p-4 sm:p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <img
                        src={currentRank.badgeSrc}
                        alt={`Badge ${currentRank.title}`}
                        className="h-24 w-24 shrink-0 object-contain drop-shadow-[0_0_16px_rgba(56,189,248,0.3)]"
                      />

                      <div className="min-w-0 flex-1 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-hud-mono text-[10px] uppercase tracking-widest text-[#38BDF8]">
                              SEU NÍVEL ATUAL · [{progression.rankTier}/
                              {progression.maxRankTier}]
                            </span>
                            <h3 className="font-pixel text-2xl font-bold leading-tight text-white">
                              {currentRank.title}
                            </h3>
                          </div>

                          <div className="font-hud-mono inline-flex items-center gap-1.5 rounded-md border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-3 py-1 text-xs font-bold tabular-nums text-[#E9D5FF]">
                            <Zap className="h-3.5 w-3.5 text-[#C084FC]" />
                            <span>{formattedXp} XP</span>
                          </div>
                        </div>

                        <p className="text-xs leading-relaxed text-zinc-300">
                          {currentRank.summary}
                        </p>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
                            <span>
                              {progression.nextRankTitle
                                ? `Próximo nível: ${progression.nextRankTitle}`
                                : "Evolução máxima alcançada"}
                            </span>
                            <span className="tabular-nums text-zinc-300">
                              {formattedXp} XP
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#8B5CF6] to-[#10B981] transition-all duration-300"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
                          {counters.map((counter) => (
                            <div
                              key={counter.label}
                              className="rounded-lg border border-white/[0.08] bg-[#111622] px-2.5 py-1.5"
                            >
                              <p className="font-hud-mono text-[9px] uppercase tracking-wider text-zinc-500">
                                {counter.label}
                              </p>
                              <p className="font-hud-mono text-sm font-bold tabular-nums text-zinc-100">
                                {counter.value}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <p className="mt-3 border-t border-white/[0.07] pt-3 text-[11px] leading-relaxed text-zinc-400">
                      <strong className="text-zinc-200">Como funciona:</strong>{" "}
                      cada nível exige cumprir simultaneamente os requisitos de{" "}
                      <span className="text-zinc-200">jogos zerados</span>,{" "}
                      <span className="text-zinc-200">gêneros distintos</span>,{" "}
                      <span className="text-zinc-200">plataformas</span> e{" "}
                      <span className="text-zinc-200">platinas</span>. O XP é
                      calculado com base na duração estimada da campanha, estilo
                      de conclusão e replays.
                    </p>
                  </section>

                  <section className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="font-hud-mono flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-zinc-300">
                        <Trophy className="h-3.5 w-3.5 text-[#8B5CF6]" />
                        <span>Todos os níveis ({RANK_CATALOG.length})</span>
                      </h4>
                      <span className="font-hud-mono text-[10px] text-zinc-500">
                        Noob → Fearow
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {RANK_CATALOG.map((rank) => (
                        <RankTierRow
                          key={rank.tier}
                          rank={rank}
                          progression={progression}
                        />
                      ))}
                    </div>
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
