import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import {
  CheckCircle2,
  Lock,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import type { PlayerProgressionSummary } from "../../../shared/api/types";
import {
  computeRankProgressRatio,
  RANK_CATALOG,
  resolveRankCatalogItem,
} from "../../../shared/constants/ranks";

export interface ProfileRankModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  progression: PlayerProgressionSummary;
}

export function ProfileRankModal({
  open,
  onOpenChange,
  progression,
}: ProfileRankModalProps) {
  const currentRank = resolveRankCatalogItem(progression.rankTier);
  const formattedXp = new Intl.NumberFormat("pt-BR").format(
    progression.totalXp
  );
  const progressPct = Math.round(computeRankProgressRatio(progression) * 100);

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
                className="fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100vw-1.5rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-sm border border-white/15 bg-[#0D1017] shadow-2xl focus:outline-none"
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] bg-[#06070A]/90 px-5 py-4 sm:px-6">
                  <div>
                    <p className="font-hud-mono text-[10px] uppercase tracking-widest text-[#38BDF8]">
                      [ PROGRESSÃO // SISTEMA DE NÍVEIS ]
                    </p>
                    <Dialog.Title className="font-pixel mt-1 text-xl font-bold text-zinc-100">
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
                      className="rounded-sm border border-white/10 bg-[#0D1017] p-1.5 text-zinc-400 transition-colors hover:border-white/25 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </Dialog.Close>
                </div>

                {/* Body */}
                <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
                  {/* Spotlight do Nível Atual */}
                  <section className="hud-panel hud-brackets relative overflow-hidden rounded-sm border border-[#38BDF8]/30 bg-[#06070A]/85 p-4 sm:p-5">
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
                            <h3 className="font-pixel text-2xl font-bold text-white leading-tight">
                              {currentRank.title}
                            </h3>
                          </div>

                          <div className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-3 py-1 text-xs font-bold tabular-nums text-[#E9D5FF]">
                            <Zap className="h-3.5 w-3.5 text-[#C084FC]" />
                            <span>{formattedXp} XP</span>
                          </div>
                        </div>

                        <p className="text-xs leading-relaxed text-zinc-300">
                          {currentRank.summary}
                        </p>

                        {/* Linha de XP */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
                            <span>
                              {progression.nextRankTitle
                                ? `Próximo nível: ${progression.nextRankTitle}`
                                : "Evolução máxima alcançada"}
                            </span>
                            <span className="text-zinc-300 tabular-nums">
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

                        {/* Contadores atuais */}
                        <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
                          <div className="rounded-sm border border-white/[0.07] bg-[#0D1017] px-2.5 py-1.5">
                            <p className="font-hud-mono text-[9px] uppercase tracking-wider text-zinc-500">
                              Zeradas
                            </p>
                            <p className="font-hud-mono text-sm font-bold text-zinc-100 tabular-nums">
                              {progression.totalCompletedRuns}
                            </p>
                          </div>
                          <div className="rounded-sm border border-white/[0.07] bg-[#0D1017] px-2.5 py-1.5">
                            <p className="font-hud-mono text-[9px] uppercase tracking-wider text-zinc-500">
                              Gêneros
                            </p>
                            <p className="font-hud-mono text-sm font-bold text-zinc-100 tabular-nums">
                              {progression.distinctGenres}
                            </p>
                          </div>
                          <div className="rounded-sm border border-white/[0.07] bg-[#0D1017] px-2.5 py-1.5">
                            <p className="font-hud-mono text-[9px] uppercase tracking-wider text-zinc-500">
                              Plataformas
                            </p>
                            <p className="font-hud-mono text-sm font-bold text-zinc-100 tabular-nums">
                              {progression.distinctPlatforms}
                            </p>
                          </div>
                          <div className="rounded-sm border border-white/[0.07] bg-[#0D1017] px-2.5 py-1.5">
                            <p className="font-hud-mono text-[9px] uppercase tracking-wider text-zinc-500">
                              Platinas
                            </p>
                            <p className="font-hud-mono text-sm font-bold text-zinc-100 tabular-nums">
                              {progression.totalPlatinums}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <p className="mt-3 border-t border-white/[0.07] pt-3 text-[11px] leading-relaxed text-zinc-400">
                      <strong className="text-zinc-200">Como funciona:</strong>{" "}
                      cada nível exige cumprir simultaneamente os requisitos de{" "}
                      <span className="text-zinc-200">campanhas zeradas</span>,{" "}
                      <span className="text-zinc-200">gêneros distintos</span>,{" "}
                      <span className="text-zinc-200">plataformas</span> e{" "}
                      <span className="text-zinc-200">platinas</span>. O XP é
                      calculado com base na duração estimada da campanha, estilo
                      de conclusão e replays.
                    </p>
                  </section>

                  {/* Lista completa dos 11 níveis */}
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
                      {RANK_CATALOG.map((rank) => {
                        const isCurrent = rank.tier === progression.rankTier;
                        const isUnlocked = rank.tier < progression.rankTier;

                        const reqChips = [
                          {
                            label: "Zeradas",
                            value: rank.requiredRunsLabel,
                            met:
                              progression.totalCompletedRuns >= rank.requiredRuns,
                          },
                          {
                            label: "Gêneros",
                            value: rank.requiredGenresLabel,
                            met:
                              progression.distinctGenres >= rank.requiredGenres,
                          },
                          {
                            label: "Plataformas",
                            value: rank.requiredPlatformsLabel,
                            met:
                              progression.distinctPlatforms >=
                              rank.requiredPlatforms,
                          },
                          {
                            label: "Platinas",
                            value: rank.requiredPlatinumsLabel,
                            met:
                              progression.totalPlatinums >=
                              rank.requiredPlatinums,
                          },
                        ];

                        return (
                          <div
                            key={rank.tier}
                            data-testid={`rank-tier-row-${rank.tier}`}
                            className={`flex flex-col gap-3 rounded-sm border p-3.5 transition-colors sm:flex-row sm:items-center ${
                              isCurrent
                                ? "border-[#38BDF8]/65 bg-[#38BDF8]/[0.08] hud-glow-cyan"
                                : isUnlocked
                                  ? "border-[#10B981]/30 bg-[#06070A]/80"
                                  : "border-white/[0.08] bg-[#06070A]/65"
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
                                  <span className="font-hud-mono text-[10px] font-bold text-zinc-400">
                                    [{String(rank.tier).padStart(2, "0")}/11]
                                  </span>
                                  {isCurrent && (
                                    <span className="font-hud-mono rounded-sm border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#7DD3FC]">
                                      Atual
                                    </span>
                                  )}
                                  {isUnlocked && (
                                    <span className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-[#10B981]/45 bg-[#10B981]/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#6EE7B7]">
                                      <CheckCircle2 className="h-2.5 w-2.5" />
                                      <span>Alcançado</span>
                                    </span>
                                  )}
                                  {!isCurrent && !isUnlocked && (
                                    <span className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-white/10 bg-white/[0.03] px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-zinc-500">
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
                              <p className="text-xs leading-relaxed text-zinc-300">
                                {rank.summary}
                              </p>

                              <div className="flex flex-wrap items-center gap-1.5">
                                {reqChips.map((chip) => {
                                  const showMetHighlight =
                                    rank.tier > 1 && chip.met;
                                  return (
                                    <span
                                      key={chip.label}
                                      className={`font-hud-mono inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[10px] tabular-nums ${
                                        showMetHighlight
                                          ? "border-[#10B981]/40 bg-[#10B981]/10 text-[#6EE7B7]"
                                          : "border-white/[0.08] bg-[#0D1017] text-zinc-300"
                                      }`}
                                    >
                                      <span className="text-zinc-400">
                                        {chip.label}:
                                      </span>
                                      <strong className="font-semibold">
                                        {chip.value}
                                      </strong>
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        );
                      })}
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
