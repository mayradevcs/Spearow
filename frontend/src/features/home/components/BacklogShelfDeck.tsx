import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Clock,
  Dices,
  HardDrive,
  PauseCircle,
  Play,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import {
  abbreviatePlatform,
  formatCampaignHours,
  formatDurationCompact,
} from "../../../shared/lib/formatters";

export interface BacklogShelfDeckProps {
  wantToPlay: ShelfEntryDto[];
  paused: ShelfEntryDto[];
  completed: ShelfEntryDto[];
  onStartGame: (entryId: string) => Promise<void>;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  onOpenCampaignDrawer: (entry: ShelfEntryDto) => void;
  externalSpinTrigger?: number;
}

type DeckTab = "quero-jogar" | "pausados" | "finalizados";

function getEstimatedCampaignLabel(entry: ShelfEntryDto): string | null {
  return formatCampaignHours(
    entry.mainStoryMinutes ??
      entry.timeToBeatNormallyMinutes ??
      entry.timeToBeatHastilyMinutes ??
      null
  );
}

export function BacklogShelfDeck({
  wantToPlay,
  paused,
  completed,
  onStartGame,
  onOpenLogSession,
  onOpenCampaignDrawer,
  externalSpinTrigger = 0,
}: BacklogShelfDeckProps) {
  const [activeTab, setActiveTab] = useState<DeckTab>("quero-jogar");
  const [isSpinning, setIsSpinning] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState<number | null>(null);
  const [pickedEntry, setPickedEntry] = useState<ShelfEntryDto | null>(null);
  const [startingId, setStartingId] = useState<string | null>(null);

  const spinTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastExternalTriggerRef = useRef(externalSpinTrigger);

  const itemsByTab: Record<DeckTab, ShelfEntryDto[]> = useMemo(
    () => ({
      "quero-jogar": wantToPlay,
      pausados: paused,
      finalizados: completed,
    }),
    [wantToPlay, paused, completed]
  );

  const currentItems = itemsByTab[activeTab];
  const visibleItems = currentItems.slice(0, 5);

  const clearSpinTimer = () => {
    if (spinTimerRef.current !== null) {
      clearTimeout(spinTimerRef.current);
      spinTimerRef.current = null;
    }
  };

  useEffect(() => clearSpinTimer, []);

  const triggerRoulette = (poolOverride?: ShelfEntryDto[]) => {
    const pool = poolOverride ?? currentItems;
    if (pool.length === 0) return;

    clearSpinTimer();

    if (pool.length === 1) {
      setPickedEntry(pool[0]!);
      setHighlightIndex(0);
      setIsSpinning(false);
      return;
    }

    setIsSpinning(true);
    setPickedEntry(null);

    const visibleCap = Math.min(pool.length, 5);
    const totalSteps = 8;
    const finalIndex = Math.floor(Math.random() * pool.length);
    let step = 0;

    const runStep = () => {
      if (step < totalSteps) {
        setHighlightIndex(step % visibleCap);
        step += 1;
        spinTimerRef.current = setTimeout(runStep, 65 + step * 14);
      } else {
        setHighlightIndex(finalIndex < visibleCap ? finalIndex : null);
        setPickedEntry(pool[finalIndex]!);
        setIsSpinning(false);
      }
    };

    runStep();
  };

  useEffect(() => {
    if (externalSpinTrigger > lastExternalTriggerRef.current) {
      lastExternalTriggerRef.current = externalSpinTrigger;
      setActiveTab("quero-jogar");
      triggerRoulette(wantToPlay);
    }
  }, [externalSpinTrigger, wantToPlay]);

  const tabMeta: Array<{
    id: DeckTab;
    label: string;
    count: number;
    href: string;
    accentClass: string;
  }> = [
    {
      id: "quero-jogar",
      label: "Quero Jogar",
      count: wantToPlay.length,
      href: "/estante/quero-jogar",
      accentClass: "text-[#38BDF8]",
    },
    {
      id: "pausados",
      label: "Pausados",
      count: paused.length,
      href: "/estante/pausados",
      accentClass: "text-[#FCD34D]",
    },
    {
      id: "finalizados",
      label: "Zerados",
      count: completed.length,
      href: "/estante/finalizados",
      accentClass: "text-[#C4B5FD]",
    },
  ];

  const activeMeta = tabMeta.find((t) => t.id === activeTab) ?? tabMeta[0]!;
  const canSpin =
    (activeTab === "quero-jogar" || activeTab === "pausados") &&
    currentItems.length > 0;

  return (
    <section data-testid="home-backlog-deck" className="space-y-4">
      {/* Header + Tabs + Roulette CTA */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-hud-mono text-[10px] uppercase tracking-widest text-[#38BDF8]">
            [ ESTANTE INTERATIVA // DECIDA SEU PRÓXIMO PASSO ]
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h2 className="font-pixel text-2xl font-bold text-zinc-100">
              {activeMeta.label}
            </h2>

            <div
              role="tablist"
              aria-label="Filtrar vitrine da estante"
              className="inline-flex items-center rounded-sm border border-white/[0.08] bg-[#06070A] p-0.5"
            >
              {tabMeta.map((tab) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      clearSpinTimer();
                      setIsSpinning(false);
                      setHighlightIndex(null);
                      setPickedEntry(null);
                      setActiveTab(tab.id);
                    }}
                    className={`relative font-hud-mono rounded-sm px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                      isSelected
                        ? "text-white"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="home-deck-tab"
                        transition={{
                          type: "spring",
                          stiffness: 420,
                          damping: 32,
                        }}
                        className="absolute inset-0 rounded-sm border border-white/15 bg-white/[0.08]"
                      />
                    )}
                    <span className="relative z-10">
                      {tab.label}{" "}
                      <span className={`${tab.accentClass} tabular-nums`}>
                        ({tab.count})
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {canSpin && (
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              disabled={isSpinning}
              onClick={() => triggerRoulette()}
              data-testid="backlog-roulette-btn"
              className="hud-cut-sm font-hud-mono inline-flex items-center gap-1.5 border border-[#8B5CF6]/55 bg-[#8B5CF6]/20 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#8B5CF6]/30 disabled:opacity-70 hud-glow-violet"
            >
              <Dices
                className={`h-3.5 w-3.5 text-[#C4B5FD] ${
                  isSpinning ? "animate-spin" : ""
                }`}
              />
              <span>
                {isSpinning ? "Sorteando..." : "Sortear próximo jogo"}
              </span>
            </motion.button>
          )}

          <Link
            to={activeMeta.href}
            className="font-hud-mono inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-[#38BDF8] transition-colors"
          >
            <span>Ver todos</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Roulette Spotlight Reveal Banner */}
      <AnimatePresence>
        {pickedEntry && (
          <motion.div
            key={pickedEntry.id}
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.24, ease: "easeOut" }}
            data-testid="backlog-roulette-result"
            className="hud-panel hud-brackets relative overflow-hidden rounded-sm border-[#8B5CF6]/55 bg-[#0D1017] p-4 shadow-xl"
          >
            {pickedEntry.coverUrl && (
              <>
                <img
                  src={pickedEntry.coverUrl}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover blur-3xl opacity-20 saturate-150"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06070A]/92 via-[#06070A]/84 to-[#06070A]/94"
                />
              </>
            )}

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                {pickedEntry.coverUrl && (
                  <img
                    src={pickedEntry.coverUrl}
                    alt={pickedEntry.title}
                    className="h-16 w-12 shrink-0 rounded-sm border border-[#8B5CF6]/50 object-cover shadow-lg"
                  />
                )}
                <div className="min-w-0">
                  <p className="font-hud-mono inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-[#C4B5FD]">
                    <Sparkles className="h-3 w-3" />
                    <span>Sorteado para sua próxima sessão</span>
                  </p>
                  <p className="font-pixel truncate text-xl font-bold text-white">
                    {pickedEntry.title}
                  </p>
                  <p className="font-hud-mono text-[11px] text-zinc-400">
                    {abbreviatePlatform(pickedEntry.platform)}
                    {pickedEntry.genres[0] ? ` • ${pickedEntry.genres[0]}` : ""}
                    {getEstimatedCampaignLabel(pickedEntry)
                      ? ` • ~${getEstimatedCampaignLabel(pickedEntry)}`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenLogSession) {
                      onOpenLogSession(pickedEntry);
                    } else {
                      void onStartGame(pickedEntry.id);
                    }
                  }}
                  className="hud-cut-sm inline-flex items-center gap-1.5 border border-[#10B981]/60 bg-[#10B981]/20 px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#10B981]/30 hud-glow-emerald"
                >
                  <Play className="h-3.5 w-3.5 fill-current text-[#10B981]" />
                  <span>
                    {onOpenLogSession ? "Registrar sessão" : "Começar agora"}
                  </span>
                </button>

                {currentItems.length > 1 && (
                  <button
                    type="button"
                    onClick={() => triggerRoulette()}
                    className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-white/[0.12] bg-[#06070A] px-3 py-2 text-[11px] text-zinc-300 hover:border-[#8B5CF6]/50 hover:text-white"
                  >
                    <Dices className="h-3 w-3" />
                    <span>Outro</span>
                  </button>
                )}

                <button
                  type="button"
                  aria-label="Fechar sugestão sorteada"
                  onClick={() => {
                    setPickedEntry(null);
                    setHighlightIndex(null);
                  }}
                  className="rounded-sm border border-white/[0.1] bg-[#06070A] p-1.5 text-zinc-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cards Grid */}
      {visibleItems.length === 0 ? (
        <motion.div
          key={`empty-${activeTab}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          className="hud-panel rounded-sm p-5 flex flex-wrap items-center justify-between gap-3"
        >
            <p className="text-xs text-zinc-400">
              {activeTab === "quero-jogar" &&
                "Sua fila de Quero Jogar está vazia. Explore o catálogo para salvar próximas campanhas."}
              {activeTab === "pausados" &&
                "Nenhuma campanha pausada no momento — ótimo ritmo!"}
              {activeTab === "finalizados" &&
                "Ainda não há jogos finalizados na sua estante. Sua primeira zerada desbloqueia XP e progresso de patente."}
            </p>
            <Link
              to="/catalogo"
              className="font-hud-mono rounded-sm border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-3 py-1.5 text-xs font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/25"
            >
              + Explorar catálogo
            </Link>
          </motion.div>
        ) : (
          <motion.div
            key={`grid-${activeTab}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4"
          >
            {visibleItems.map((entry, idx) => {
              const estLabel = getEstimatedCampaignLabel(entry);
              const isHighlighted =
                highlightIndex === idx || pickedEntry?.id === entry.id;
              const isPlatinum =
                entry.completionTier === "Platinum" ||
                entry.completion?.completed100Percent;

              return (
                <motion.article
                  key={entry.id}
                  whileHover={{ y: -4 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  className={`hud-panel group flex flex-col overflow-hidden rounded-sm transition-all ${
                    isHighlighted
                      ? "border-[#8B5CF6] ring-1 ring-[#8B5CF6]/70 shadow-[0_0_24px_-4px_rgba(139,92,246,0.55)]"
                      : "hover:border-[#38BDF8]/55"
                  }`}
                >
                  {/* Poster First */}
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#06070A]">
                    <button
                      type="button"
                      onClick={() => onOpenCampaignDrawer(entry)}
                      aria-label={`Ver detalhes de ${entry.title}`}
                      className="block h-full w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                    >
                      {entry.coverUrl ? (
                        <img
                          src={entry.coverUrl}
                          alt={entry.title}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-108"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-[#0D1017] p-3 text-center font-pixel text-xs text-zinc-400">
                          {entry.title}
                        </div>
                      )}
                    </button>

                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#06070A] via-[#06070A]/75 to-transparent"
                    />

                    {/* Top Right Context Badge */}
                    {activeTab === "finalizados" ? (
                      <span
                        className={`font-hud-mono pointer-events-none absolute top-2 right-2 inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                          isPlatinum
                            ? "border-[#F59E0B]/60 bg-[#06070A]/90 text-[#FCD34D]"
                            : "border-[#8B5CF6]/55 bg-[#06070A]/90 text-[#D8B4FE]"
                        }`}
                      >
                        <Trophy className="h-2.5 w-2.5" />
                        {isPlatinum ? "100%" : entry.completionYear ?? "Zerado"}
                      </span>
                    ) : activeTab === "pausados" ? (
                      <span className="font-hud-mono pointer-events-none absolute top-2 right-2 inline-flex items-center gap-1 rounded-sm border border-[#F59E0B]/50 bg-[#06070A]/90 px-1.5 py-0.5 text-[9px] font-semibold text-[#FCD34D]">
                        <PauseCircle className="h-2.5 w-2.5" />
                        {entry.totalMinutes > 0
                          ? formatDurationCompact(entry.totalMinutes)
                          : "Pausado"}
                      </span>
                    ) : estLabel ? (
                      <span className="font-hud-mono pointer-events-none absolute top-2 right-2 inline-flex items-center gap-1 rounded-sm border border-white/15 bg-[#06070A]/85 px-1.5 py-0.5 text-[9px] text-zinc-200">
                        <Clock className="h-2.5 w-2.5 text-[#38BDF8]" />~
                        {estLabel}
                      </span>
                    ) : null}

                    <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3">
                      <p className="font-pixel line-clamp-2 text-sm font-bold leading-snug text-zinc-100">
                        {entry.title}
                      </p>
                      <p className="font-hud-mono mt-0.5 truncate text-[10px] text-zinc-300">
                        {abbreviatePlatform(entry.platform)}
                        {entry.releaseYear > 0 ? ` • ${entry.releaseYear}` : ""}
                      </p>
                    </div>
                  </div>

                  {/* Quick Footer Action */}
                  <div className="p-2.5 bg-[#0D1017]">
                    {activeTab === "finalizados" ? (
                      <button
                        type="button"
                        onClick={() => onOpenCampaignDrawer(entry)}
                        className="hud-cut-sm inline-flex w-full items-center justify-center gap-1.5 border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 hover:bg-[#8B5CF6]/25 px-2.5 py-1.5 text-[11px] font-semibold text-[#D8B4FE] hover:text-white transition-colors"
                      >
                        <HardDrive className="h-3 w-3" />
                        <span>Ver diário</span>
                      </button>
                    ) : onOpenLogSession ? (
                      <button
                        type="button"
                        onClick={() => onOpenLogSession(entry)}
                        className="hud-cut-sm inline-flex w-full items-center justify-center gap-1.5 border border-[#38BDF8]/45 bg-[#38BDF8]/15 hover:bg-[#38BDF8]/25 px-2.5 py-1.5 text-[11px] font-semibold text-[#38BDF8] hover:text-white transition-colors"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>
                          {activeTab === "pausados"
                            ? "Retomar sessão"
                            : "Registrar sessão"}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={startingId === entry.id}
                        onClick={async () => {
                          setStartingId(entry.id);
                          try {
                            await onStartGame(entry.id);
                          } finally {
                            setStartingId(null);
                          }
                        }}
                        className="hud-cut-sm inline-flex w-full items-center justify-center gap-1.5 border border-[#10B981]/45 bg-[#10B981]/15 hover:bg-[#10B981]/25 px-2.5 py-1.5 text-[11px] font-semibold text-[#10B981] hover:text-white transition-colors disabled:opacity-60"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>
                          {activeTab === "pausados" ? "Retomar" : "Começar"}
                        </span>
                      </button>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </motion.div>
        )}
    </section>
  );
}
