import { useState } from "react";
import { Link } from "react-router";
import { motion } from "motion/react";
import {
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  HardDrive,
  Play,
  Sparkles,
} from "lucide-react";
import type { AnalyticsDto, ShelfEntryDto } from "../../../shared/api/types";
import {
  abbreviatePlatform,
  formatCampaignHours,
  formatDurationCompact,
  formatRelativeDate,
} from "../../../shared/lib/formatters";
import { parseSessionMinutes } from "../../../shared/lib/sessionTimeParser";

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

function resolveEstimatedMinutes(entry: ShelfEntryDto): number | null {
  const candidates = [
    entry.mainStoryMinutes,
    entry.timeToBeatNormallyMinutes,
    entry.timeToBeatHastilyMinutes,
    entry.explorerMinutes,
  ];
  for (const minutes of candidates) {
    if (minutes && minutes > 0) return minutes;
  }
  return null;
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
  const [inlineFormOpenId, setInlineFormOpenId] = useState<string | null>(null);
  const [hoursInput, setHoursInput] = useState("");
  const [noteInput, setNoteInput] = useState("");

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
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="font-hud-mono text-[10px] uppercase tracking-widest text-[#10B981]">
            [ CAMPANHAS ATIVAS // PALCO PRINCIPAL ]
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-2.5">
            <h2 className="font-pixel text-2xl font-bold text-zinc-100">
              Jogando Agora
            </h2>
            <span className="font-hud-mono rounded-sm border border-[#10B981]/40 bg-[#10B981]/10 px-2 py-0.5 text-[10px] uppercase tracking-wider text-[#6EE7B7]">
              {playingNow.length}{" "}
              {playingNow.length === 1 ? "ativa" : "ativas"}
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

      {/* Empty Active State */}
      {!activeEntry ? (
        <div className="hud-panel hud-brackets flex-1 rounded-sm p-6 flex flex-col justify-center gap-4">
          <div className="space-y-1.5">
            <p className="font-pixel text-xl font-bold text-zinc-100">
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
        <div className="hud-panel hud-brackets relative flex-1 overflow-hidden rounded-sm p-5 sm:p-6 flex flex-col justify-between gap-5">
          {/* Ambient Cover Glow */}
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
              <div className="absolute inset-0 bg-gradient-to-r from-[#06070A]/92 via-[#06070A]/82 to-[#06070A]/94" />
            </motion.div>
          )}

          {/* Animated Spotlight Body */}
          <motion.article
            key={activeEntry.id}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="relative z-10 flex flex-col sm:flex-row gap-5 items-start"
          >
              {/* Dominant Poster */}
              <motion.button
                type="button"
                whileHover={{ y: -3, scale: 1.02 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => onOpenCampaignDrawer(activeEntry)}
                aria-label={`Abrir save slots de ${activeEntry.title}`}
                className="group relative aspect-[3/4] w-40 sm:w-44 shrink-0 overflow-hidden rounded-sm border border-white/15 bg-[#06070A] shadow-2xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                {activeEntry.coverUrl ? (
                  <img
                    src={activeEntry.coverUrl}
                    alt={activeEntry.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-[#0D1017] p-3 text-center font-pixel text-sm text-zinc-400">
                    {activeEntry.title}
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#06070A] via-[#06070A]/65 to-transparent"
                />
                <span className="font-hud-mono absolute top-2 left-2 rounded-sm border border-[#10B981]/45 bg-[#06070A]/90 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#6EE7B7]">
                  EM FOCO
                </span>
                <span className="font-hud-mono absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-sm border border-[#10B981]/45 bg-[#06070A]/90 px-2 py-0.5 text-[10px] font-semibold text-[#10B981] tabular-nums">
                  <Clock className="h-3 w-3" />
                  {activeEntry.totalMinutes > 0
                    ? formatDurationCompact(activeEntry.totalMinutes)
                    : "Sem sessões"}
                </span>
              </motion.button>

              {/* Campaign Details & Actions */}
              <div className="min-w-0 flex-1 flex flex-col justify-between gap-4 w-full">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="font-pixel text-2xl sm:text-[28px] font-bold text-zinc-100 leading-tight">
                      {activeEntry.title}
                    </h3>
                    {activeEntry.lastSessionDate && (
                      <span className="font-hud-mono shrink-0 rounded-sm border border-white/[0.08] bg-[#06070A]/80 px-2 py-0.5 text-[10px] text-zinc-400">
                        Última:{" "}
                        <strong className="text-zinc-200">
                          {formatRelativeDate(
                            activeEntry.lastSessionDate,
                            analytics.todayDate
                          )}
                        </strong>
                      </span>
                    )}
                  </div>

                  <div className="font-hud-mono flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded-sm border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-2 py-0.5 text-[#7DD3FC]">
                      {abbreviatePlatform(activeEntry.platform)}
                    </span>
                    {activeEntry.genres.slice(0, 2).map((genre) => (
                      <span
                        key={genre}
                        className="rounded-sm border border-white/[0.08] bg-[#06070A]/75 px-2 py-0.5 text-zinc-300"
                      >
                        {genre}
                      </span>
                    ))}
                    {activeEntry.releaseYear > 0 && (
                      <span className="rounded-sm border border-white/[0.08] bg-[#06070A]/75 px-2 py-0.5 text-zinc-400">
                        {activeEntry.releaseYear}
                      </span>
                    )}
                    <span className="rounded-sm border border-white/[0.08] bg-[#06070A]/75 px-2 py-0.5 text-zinc-300 tabular-nums">
                      {activeEntry.sessionCount}{" "}
                      {activeEntry.sessionCount === 1 ? "sessão" : "sessões"}
                    </span>
                  </div>

                  {/* Estimated Campaign Pace Bar (only when reference hours exist) */}
                  {(() => {
                    const estMinutes = resolveEstimatedMinutes(activeEntry);
                    if (!estMinutes) return null;
                    const ratio = Math.min(
                      100,
                      Math.round((activeEntry.totalMinutes / estMinutes) * 100)
                    );
                    const estLabel = formatCampaignHours(estMinutes);
                    return (
                      <div className="pt-1 space-y-1">
                        <div className="flex items-center justify-between font-hud-mono text-[10px] text-zinc-400">
                          <span>Jornada vs. média da história ({estLabel})</span>
                          <span className="text-[#6EE7B7] tabular-nums">
                            {formatDurationCompact(activeEntry.totalMinutes)} /{" "}
                            {estLabel}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.max(4, ratio)}%` }}
                            transition={{ duration: 0.6, ease: "easeOut" }}
                            className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#38BDF8]"
                          />
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Save Slot — Tactical Memory Card */}
                <div className="rounded-sm border border-white/[0.08] border-l-2 border-l-[#8B5CF6] bg-[#06070A]/85 px-3.5 py-2.5">
                  <div className="font-hud-mono mb-1 flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                      <BookmarkCheck className="h-3 w-3 text-[#8B5CF6]" />
                      <span>Save Slot // Último checkpoint</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenCampaignDrawer(activeEntry)}
                      className="text-[#C4B5FD] hover:text-white transition-colors"
                    >
                      Ver diário →
                    </button>
                  </div>
                  {(activeEntry.lastCheckpointNote ?? activeEntry.lastNote) ? (
                    <p className="line-clamp-2 text-xs sm:text-[13px] leading-relaxed text-zinc-200">
                      “{activeEntry.lastCheckpointNote ?? activeEntry.lastNote}”
                    </p>
                  ) : (
                    <p className="text-xs italic text-zinc-500">
                      Nenhum checkpoint salvo ainda — registre sua próxima
                      sessão com uma nota curta de até 140 caracteres.
                    </p>
                  )}
                </div>

                {/* Primary & Secondary Actions */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      if (onOpenLogSession) {
                        onOpenLogSession(activeEntry);
                        return;
                      }
                      setInlineFormOpenId((prev) =>
                        prev === activeEntry.id ? null : activeEntry.id
                      );
                    }}
                    className="hud-cut-sm hud-shimmer inline-flex items-center gap-1.5 border border-[#38BDF8]/65 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#38BDF8]/30 hud-glow-cyan"
                  >
                    <Play className="h-3.5 w-3.5 fill-current text-[#38BDF8]" />
                    <span>Registrar sessão</span>
                  </motion.button>

                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => onOpenCampaignDrawer(activeEntry)}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-white/[0.12] bg-[#06070A]/85 px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-[#8B5CF6]/55 hover:text-white"
                  >
                    <HardDrive className="h-3.5 w-3.5 text-[#8B5CF6]" />
                    <span>Save Slots</span>
                  </motion.button>

                  {onRequestComplete && (
                    <motion.button
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => onRequestComplete(activeEntry)}
                      className="inline-flex items-center gap-1.5 rounded-sm border border-[#10B981]/45 bg-[#10B981]/12 px-3 py-2 text-xs font-semibold text-[#6EE7B7] transition-colors hover:bg-[#10B981]/22 hover:text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                      <span>Zerei!</span>
                    </motion.button>
                  )}
                </div>

                {/* Inline fallback form when no LogSessionModal callback is provided */}
                {!onOpenLogSession && inlineFormOpenId === activeEntry.id && (
                  <form
                    className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-3 border-t border-white/[0.08]"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await onRegisterSession(activeEntry.id, {
                        percentageReached: 0,
                        minutesPlayed: parseSessionMinutes(hoursInput),
                        note: noteInput.trim().slice(0, 140) || null,
                      });
                      setHoursInput("");
                      setNoteInput("");
                      setInlineFormOpenId(null);
                    }}
                  >
                    <input
                      type="text"
                      value={hoursInput}
                      onChange={(e) => setHoursInput(e.target.value)}
                      placeholder="Tempo (ex: 1,5)"
                      className="rounded-sm bg-[#06070A] border border-white/[0.1] px-2.5 py-1.5 text-xs text-zinc-100"
                    />
                    <input
                      type="text"
                      maxLength={140}
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value.slice(0, 140))}
                      placeholder="Checkpoint (140c)"
                      className="sm:col-span-2 rounded-sm bg-[#06070A] border border-white/[0.1] px-2.5 py-1.5 text-xs text-zinc-100"
                    />
                    <button
                      type="submit"
                      className="sm:col-span-3 rounded-sm bg-[#38BDF8]/20 border border-[#38BDF8]/45 py-1.5 text-xs font-semibold text-white hover:bg-[#38BDF8]/30"
                    >
                      Salvar sessão
                    </button>
                  </form>
                )}
              </div>
            </motion.article>

          {/* Interactive Campaign Switcher when multiple games are being played */}
          {playingNow.length > 1 && (
            <div className="relative z-10 border-t border-white/[0.08] pt-3.5 space-y-2">
              <div className="flex items-center justify-between font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
                <span>Alternar campanha em foco ({playingNow.length})</span>
                <span className="text-zinc-500">Clique para trocar o palco</span>
              </div>

              <div className="flex flex-wrap gap-2">
                {playingNow.map((entry) => {
                  const isSelected = entry.id === activeEntry.id;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => onSelectId(entry.id)}
                      className={`relative flex items-center gap-2.5 rounded-sm border px-2.5 py-1.5 text-left transition-colors ${
                        isSelected
                          ? "border-[#10B981]/60 text-white"
                          : "border-white/[0.08] bg-[#06070A]/75 text-zinc-400 hover:border-white/25 hover:text-zinc-200"
                      }`}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="home-active-campaign-pill"
                          transition={{
                            type: "spring",
                            stiffness: 380,
                            damping: 30,
                          }}
                          className="absolute inset-0 -z-0 rounded-sm bg-[#10B981]/15"
                        />
                      )}
                      {entry.coverUrl && (
                        <img
                          src={entry.coverUrl}
                          alt=""
                          aria-hidden="true"
                          className="relative z-10 h-8 w-6 shrink-0 rounded-[2px] object-cover border border-white/10"
                        />
                      )}
                      <div className="relative z-10 min-w-0">
                        <p className="font-hud-mono max-w-[140px] truncate text-[11px] font-semibold">
                          {entry.title}
                        </p>
                        <p className="font-hud-mono text-[10px] text-zinc-400 tabular-nums">
                          {abbreviatePlatform(entry.platform)} •{" "}
                          {entry.totalMinutes > 0
                            ? formatDurationCompact(entry.totalMinutes)
                            : "0m"}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
