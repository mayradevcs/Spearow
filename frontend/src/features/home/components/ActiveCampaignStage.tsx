import { Link } from "react-router";
import { motion } from "motion/react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  Sparkles,
} from "lucide-react";
import type { AnalyticsDto, ShelfEntryDto } from "../../../shared/api/types";
import { ActiveCampaignSpotlight } from "./ActiveCampaignSpotlight";
import { ActiveCampaignSwitcher } from "./ActiveCampaignSwitcher";

export interface ActiveCampaignStageProps {
  playingNow: ShelfEntryDto[];
  pausedCount: number;
  analytics: AnalyticsDto;
  selectedId: string | null;
  onSelectId: (id: string) => void;
  onRegisterSession: (
    entryId: string,
    payload: {
      percentageReached: number;
      minutesPlayed: number | null;
      note: string | null;
    }
  ) => Promise<void>;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  onOpenCampaignDrawer: (entry: ShelfEntryDto) => void;
  onRequestComplete?: (entry: ShelfEntryDto) => void;
  onPickRandomFromQueue?: () => void;
  hasQueueGames: boolean;
}

export function ActiveCampaignStage({
  playingNow,
  pausedCount,
  analytics,
  selectedId,
  onSelectId,
  onRegisterSession,
  onOpenLogSession,
  onOpenCampaignDrawer,
  onRequestComplete,
  onPickRandomFromQueue,
  hasQueueGames,
}: ActiveCampaignStageProps) {
  const activeIndex = Math.max(
    0,
    playingNow.findIndex((entry) => entry.id === selectedId)
  );
  const activeEntry = playingNow[activeIndex] ?? playingNow[0] ?? null;

  const handleCycle = (direction: -1 | 1) => {
    if (playingNow.length <= 1) return;
    const nextIdx =
      (activeIndex + direction + playingNow.length) % playingNow.length;
    const nextEntry = playingNow[nextIdx];
    if (nextEntry) onSelectId(nextEntry.id);
  };

  return (
    <section
      data-testid="home-active-stage"
      className="space-y-4 flex flex-col h-full"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="font-hud-mono text-[10px] uppercase tracking-widest text-[#10B981]">
            Campanhas Ativas
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-2.5">
            <h2 className="font-sans text-2xl font-bold text-zinc-100">
              Jogando Agora
            </h2>
            <span className="font-hud-mono rounded-sm border border-[#10B981]/40 bg-[#10B981]/10 px-2 py-0.5 text-[10px] uppercase tracking-wider text-[#6EE7B7]">
              {playingNow.length} {playingNow.length === 1 ? "ativa" : "ativas"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {playingNow.length > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Campanha ativa anterior"
                onClick={() => handleCycle(-1)}
                className="rounded-sm border border-white/[0.1] bg-[#0D1017] p-1 text-zinc-400 transition-colors hover:border-[#10B981]/50 hover:text-white"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Próxima campanha ativa"
                onClick={() => handleCycle(1)}
                className="rounded-sm border border-white/[0.1] bg-[#0D1017] p-1 text-zinc-400 transition-colors hover:border-[#10B981]/50 hover:text-white"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {pausedCount > 0 && (
            <Link
              to="/estante/pausados"
              className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-2.5 py-1 text-[11px] text-[#FCD34D] hover:bg-[#F59E0B]/20 transition-colors"
            >
              <span>
                {pausedCount} {pausedCount === 1 ? "pausado" : "pausados"}
              </span>
            </Link>
          )}

          <Link
            to="/estante/jogando-agora"
            className="font-hud-mono inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-[#38BDF8] transition-colors"
          >
            <span>Abrir estante</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {!activeEntry ? (
        <div className="flex-1 rounded-lg border border-white/10 bg-[#111622] p-6 flex flex-col justify-center gap-4">
          <div className="space-y-1.5">
            <p className="text-xl font-bold text-zinc-100">
              Nenhuma campanha em andamento no momento
            </p>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-md leading-relaxed">
              Escolha um título da sua fila abaixo para começar sua próxima
              história — ao registrar a primeira sessão, ele aparece aqui em
              destaque automaticamente.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {hasQueueGames && onPickRandomFromQueue && (
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={onPickRandomFromQueue}
                className="hud-cut-sm inline-flex items-center gap-1.5 border border-[#8B5CF6]/60 bg-[#8B5CF6]/20 px-4 py-2 text-xs font-semibold text-white hover:bg-[#8B5CF6]/30 hud-glow-violet"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#C4B5FD]" />
                <span>Sortear da minha fila</span>
              </motion.button>
            )}
            <Link
              to="/catalogo"
              className="hud-cut-sm inline-flex items-center gap-1.5 border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-4 py-2 text-xs font-semibold text-white hover:bg-[#38BDF8]/25"
            >
              <Compass className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>Explorar catálogo</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="relative flex-1 overflow-hidden rounded-lg border border-white/10 bg-[#111622] p-5 sm:p-6 flex flex-col justify-between gap-5">
          {activeEntry.coverUrl && (
            <motion.div
              key={`bg-${activeEntry.id}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.35 }}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
            >
              <img
                src={activeEntry.coverUrl}
                alt=""
                className="h-full w-full scale-125 object-cover blur-3xl opacity-22 saturate-150"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#111622]/94 via-[#111622]/85 to-[#111622]/94" />
            </motion.div>
          )}

          <ActiveCampaignSpotlight
            activeEntry={activeEntry}
            todayDate={analytics.todayDate}
            onRegisterSession={onRegisterSession}
            onOpenLogSession={onOpenLogSession}
            onOpenCampaignDrawer={onOpenCampaignDrawer}
            onRequestComplete={onRequestComplete}
          />

          <ActiveCampaignSwitcher
            playingNow={playingNow}
            activeEntryId={activeEntry.id}
            onSelectId={onSelectId}
          />
        </div>
      )}
    </section>
  );
}
