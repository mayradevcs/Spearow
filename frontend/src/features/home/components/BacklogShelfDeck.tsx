import { useState } from "react";
import { Link } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Dices } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import {
  useBacklogRoulette,
  type BacklogDeckTab,
  type RaffleStatus,
} from "../hooks/useBacklogRoulette";
import { BacklogGameCard } from "./BacklogGameCard";
import { BacklogRouletteBanner } from "./BacklogRouletteBanner";

export interface BacklogShelfDeckProps {
  wantToPlay: ShelfEntryDto[];
  playingNow?: ShelfEntryDto[];
  paused: ShelfEntryDto[];
  onStartGame: (entryId: string) => Promise<void>;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  onOpenCampaignDrawer: (entry: ShelfEntryDto) => void;
  externalSpinTrigger?: number;
}

export function BacklogShelfDeck({
  wantToPlay,
  playingNow = [],
  paused,
  onStartGame,
  onOpenLogSession,
  onOpenCampaignDrawer,
  externalSpinTrigger = 0,
}: BacklogShelfDeckProps) {
  const [startingId, setStartingId] = useState<string | null>(null);
  const roulette = useBacklogRoulette({
    wantToPlay,
    playingNow,
    paused,
    externalSpinTrigger,
  });

  const raffleOptions: Array<{
    id: RaffleStatus;
    label: string;
    count: number;
  }> = [
    { id: "quero-jogar", label: "Quero Jogar", count: wantToPlay.length },
    { id: "jogando-agora", label: "Jogando Agora", count: playingNow.length },
    { id: "pausados", label: "Pausados", count: paused.length },
  ];

  const tabMeta: Array<{
    id: BacklogDeckTab;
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
  ];

  const activeMeta =
    tabMeta.find((t) => t.id === roulette.activeTab) ?? tabMeta[0]!;

  const handleStart = async (entryId: string) => {
    setStartingId(entryId);
    try {
      await onStartGame(entryId);
    } finally {
      setStartingId(null);
    }
  };

  return (
    <section data-testid="home-backlog-deck" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-hud-mono text-[10px] uppercase tracking-widest text-[#38BDF8]">
            Estante Interativa
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-bold text-zinc-100">
              {activeMeta.label}
            </h2>

            <div
              role="tablist"
              aria-label="Filtrar vitrine da estante"
              className="inline-flex items-center rounded-sm border border-white/[0.08] bg-[#06070A] p-0.5"
            >
              {tabMeta.map((tab) => {
                const isSelected = roulette.activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => roulette.selectTab(tab.id)}
                    className={`font-hud-mono relative rounded-sm px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition-colors ${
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
          <Link
            to={activeMeta.href}
            className="font-hud-mono inline-flex items-center gap-1.5 text-xs text-zinc-400 transition-colors hover:text-[#38BDF8]"
          >
            <span>Ver todos</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Sorteio: O que eu vou jogar hoje? */}
      <div
        data-testid="home-raffle-panel"
        className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#161C2B] px-4 py-3"
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Dices className="h-4 w-4 shrink-0 text-[#C4B5FD]" />
            <span className="text-sm font-bold text-zinc-100">
              O que eu vou jogar hoje?
            </span>
          </div>

          <div
            role="group"
            aria-label="Categorias do sorteio"
            className="flex flex-wrap items-center gap-1.5"
          >
            {raffleOptions.map((option) => {
              const selected = roulette.selectedRaffleStatuses.includes(option.id);
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => roulette.toggleRaffleStatus(option.id)}
                  className={`font-hud-mono rounded-sm border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                    selected
                      ? "border-[#8B5CF6]/60 bg-[#8B5CF6]/20 text-white"
                      : "border-white/[0.1] bg-[#0D1017] text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {option.label}{" "}
                  <span className="text-zinc-400 tabular-nums">
                    ({option.count})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!roulette.canRaffle && (
            <span
              data-testid="backlog-roulette-min-notice"
              className="font-hud-mono text-[11px] text-amber-300"
            >
              Adicione +{roulette.missingForRaffle} para conseguir sortear{" "}
              {roulette.selectedRaffleStatuses.length === 1
                ? "nessa categoria"
                : "nas categorias selecionadas"}
            </span>
          )}

          <motion.button
            type="button"
            whileHover={roulette.canRaffle ? { y: -1 } : undefined}
            whileTap={roulette.canRaffle ? { scale: 0.97 } : undefined}
            disabled={!roulette.canRaffle || roulette.isSpinning}
            onClick={() => roulette.triggerRoulette()}
            data-testid="backlog-roulette-btn"
            className="hud-cut-sm font-hud-mono inline-flex items-center gap-1.5 border border-[#8B5CF6]/55 bg-[#8B5CF6]/20 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#8B5CF6]/30 disabled:cursor-not-allowed disabled:opacity-45 hud-glow-violet"
          >
            <Dices
              className={`h-3.5 w-3.5 text-[#C4B5FD] ${
                roulette.isSpinning ? "animate-spin" : ""
              }`}
            />
            <span>
              {roulette.isSpinning ? "Sorteando..." : "Sortear"}
            </span>
          </motion.button>
        </div>
      </div>

      <AnimatePresence>
        {roulette.pickedEntry && (
          <BacklogRouletteBanner
            pickedEntry={roulette.pickedEntry}
            canSpinAnother={roulette.rafflePool.length > 1}
            onStartGame={onStartGame}
            onOpenLogSession={onOpenLogSession}
            onSpinAnother={() => roulette.triggerRoulette()}
            onClose={roulette.clearPicked}
          />
        )}
      </AnimatePresence>

      {roulette.visibleItems.length === 0 ? (
        <motion.div
          key={`empty-${roulette.activeTab}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          className="hud-panel flex flex-wrap items-center justify-between gap-3 rounded-sm p-5"
        >
          <p className="text-xs text-zinc-400">
            {roulette.activeTab === "quero-jogar"
              ? "Sua fila de Quero Jogar está vazia. Explore o catálogo para salvar próximas campanhas."
              : "Nenhuma campanha pausada no momento — ótimo ritmo!"}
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
          key={`grid-${roulette.activeTab}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
        >
          {roulette.visibleItems.map((entry, idx) => (
            <BacklogGameCard
              key={entry.id}
              entry={entry}
              isPausedTab={roulette.activeTab === "pausados"}
              isHighlighted={
                roulette.highlightIndex === idx ||
                roulette.pickedEntry?.id === entry.id
              }
              isStarting={startingId === entry.id}
              onStartGame={(id) => void handleStart(id)}
              onOpenLogSession={onOpenLogSession}
              onOpenCampaignDrawer={onOpenCampaignDrawer}
            />
          ))}
        </motion.div>
      )}
    </section>
  );
}
