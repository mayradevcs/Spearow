import { useState } from "react";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  BookmarkCheck,
  Clock,
  Hourglass,
  Pencil,
  Play,
  Trophy,
} from "lucide-react";
import type {
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../../shared/api/types";
import {
  CANONICAL_PLATFORMS,
  filterCanonicalPlatforms,
  normalizeCanonicalPlatform,
} from "../../../shared/constants/platforms";
import {
  abbreviatePlatform,
  formatCampaignHours,
  formatDurationCompact,
} from "../../../shared/lib/formatters";
import { getEntryCompletionYear } from "../lib/shelfFilters";
import { ShelfStatusMenu } from "./ShelfStatusMenu";

function formatShortDatePtBr(isoDate: string | null | undefined): string | null {
  if (!isoDate) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString("pt-BR");
}

export type ShelfViewMode = "grid" | "list";

export interface ShelfCampaignCardProps {
  entry: ShelfEntryDto;
  index?: number;
  viewMode?: ShelfViewMode;
  onOpenLogSession: (entry: ShelfEntryDto) => void;
  onCompleteGame?: (entry: ShelfEntryDto) => void;
  onPauseGame?: (entry: ShelfEntryDto) => void;
  onMoveStatus?: (entry: ShelfEntryDto, status: ShelfStatusSlug) => void;
  onEditCompletion?: (entry: ShelfEntryDto) => void;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
  onUpdatePlatform?: (entry: ShelfEntryDto, playedPlatform: string) => Promise<void> | void;
}

const STATUS_VISUAL: Record<
  ShelfStatusSlug,
  {
    accentBar: string;
    hoverBorder: string;
    hoverShadow: string;
    pillClass: string;
    dotClass: string;
    label: string;
  }
> = {
  "jogando-agora": {
    accentBar: "from-[#10B981]/90 via-[#10B981]/50 to-transparent",
    hoverBorder: "hover:border-[#10B981]/45",
    hoverShadow: "hover:shadow-[0_18px_42px_-18px_rgba(16,185,129,0.32)]",
    pillClass: "border-[#10B981]/40 bg-[#06070A]/80 text-[#6EE7B7]",
    dotClass: "bg-[#10B981]",
    label: "Jogando",
  },
  pausados: {
    accentBar: "from-[#F59E0B]/90 via-[#FBBF24]/50 to-transparent",
    hoverBorder: "hover:border-[#F59E0B]/45",
    hoverShadow: "hover:shadow-[0_18px_42px_-18px_rgba(245,158,11,0.28)]",
    pillClass: "border-[#F59E0B]/40 bg-[#06070A]/80 text-[#FCD34D]",
    dotClass: "bg-[#F59E0B]",
    label: "Pausado",
  },
  "quero-jogar": {
    accentBar: "from-[#38BDF8]/90 via-[#38BDF8]/45 to-transparent",
    hoverBorder: "hover:border-[#38BDF8]/45",
    hoverShadow: "hover:shadow-[0_18px_42px_-18px_rgba(56,189,248,0.3)]",
    pillClass: "border-[#38BDF8]/40 bg-[#06070A]/80 text-[#7DD3FC]",
    dotClass: "bg-[#38BDF8]",
    label: "Quero Jogar",
  },
  finalizados: {
    accentBar: "from-[#8B5CF6]/95 via-[#C084FC]/50 to-transparent",
    hoverBorder: "hover:border-[#8B5CF6]/50",
    hoverShadow: "hover:shadow-[0_18px_42px_-18px_rgba(139,92,246,0.34)]",
    pillClass: "border-[#8B5CF6]/45 bg-[#06070A]/85 text-[#D8B4FE]",
    dotClass: "bg-[#8B5CF6]",
    label: "Zerado",
  },
  abandonados: {
    accentBar: "from-zinc-400/60 via-zinc-500/30 to-transparent",
    hoverBorder: "hover:border-white/25",
    hoverShadow: "hover:shadow-[0_18px_36px_-18px_rgba(0,0,0,0.65)]",
    pillClass: "border-white/15 bg-[#06070A]/80 text-zinc-300",
    dotClass: "bg-zinc-400",
    label: "Abandonado",
  },
};

export function ShelfCampaignCard({
  entry,
  index = 0,
  viewMode = "grid",
  onOpenLogSession,
  onCompleteGame,
  onPauseGame,
  onMoveStatus,
  onEditCompletion,
  onOpenCampaignDrawer,
  onUpdatePlatform,
}: ShelfCampaignCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editingPlatform, setEditingPlatform] = useState(false);

  const checkpoint = entry.lastCheckpointNote ?? entry.lastNote;
  const runCount = entry.runs?.length ?? 0;
  const activeRun =
    runCount > 0 ? entry.runs[entry.runs.length - 1] : undefined;
  const completionYear =
    activeRun?.status === "finalizados" && activeRun.completedYear
      ? activeRun.completedYear
      : getEntryCompletionYear(entry);
  const playedPlatform =
    normalizeCanonicalPlatform(entry.playedPlatform) ??
    (entry.playedPlatform?.trim() || null);
  const fallbackPlatforms = filterCanonicalPlatforms(
    entry.platforms?.length
      ? entry.platforms
      : (entry.officialPlatforms ?? []),
    { includeEmulator: false }
  );
  const displayFallbackPlatforms =
    fallbackPlatforms.length > 0
      ? fallbackPlatforms
      : [abbreviatePlatform(entry.platform)];
  const currentPlatformValue =
    playedPlatform ??
    normalizeCanonicalPlatform(entry.platform) ??
    displayFallbackPlatforms[0] ??
    "PC";

  const handlePlatformSelect = async (nextPlatform: string) => {
    setEditingPlatform(false);
    if (!onUpdatePlatform) return;
    await onUpdatePlatform(entry, nextPlatform);
  };

  const renderPlatformBadge = () => {
    if (editingPlatform && onUpdatePlatform) {
      return (
        <select
          aria-label={`Onde vai jogar ${entry.title}?`}
          value={currentPlatformValue}
          onChange={(e) => void handlePlatformSelect(e.target.value)}
          onBlur={() => setEditingPlatform(false)}
          autoFocus
          className="font-hud-mono rounded-sm border border-[#38BDF8]/60 bg-[#06070A] px-1.5 py-0.5 text-[10px] text-zinc-100 focus:outline-none"
        >
          {CANONICAL_PLATFORMS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );
    }

    const badgeContent = playedPlatform ? (
      <span
        data-testid="shelf-card-played-platform"
        className={`font-hud-mono inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold tracking-wider ${
          playedPlatform === "Emulador"
            ? "border-[#8B5CF6]/50 bg-[#8B5CF6]/15 text-[#D8B4FE]"
            : "border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#BAE6FD]"
        }`}
      >
        [ {playedPlatform.toUpperCase()} ]
      </span>
    ) : (
      <span className="inline-flex flex-wrap items-center gap-1">
        {displayFallbackPlatforms.map((plat) => (
          <span
            key={plat}
            className="font-hud-mono rounded-sm border border-white/[0.1] bg-[#06070A] px-1.5 py-0.5 text-[10px] font-medium text-zinc-200"
          >
            {abbreviatePlatform(plat)}
          </span>
        ))}
      </span>
    );

    if (!onUpdatePlatform) {
      return badgeContent;
    }

    return (
      <button
        type="button"
        onClick={() => setEditingPlatform(true)}
        title="Alterar plataforma (Onde vai jogar?)"
        aria-label={`Alterar plataforma de ${entry.title}`}
        className="inline-flex items-center gap-1 rounded-sm transition-opacity hover:opacity-85 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]"
      >
        {badgeContent}
      </button>
    );
  };
  const totalTimeLabel =
    entry.totalMinutes > 0
      ? formatDurationCompact(entry.totalMinutes)
      : null;
  const avgTimeLabel =
    formatCampaignHours(entry.mainStoryMinutes) ??
    formatCampaignHours(entry.explorerMinutes) ??
    formatCampaignHours(entry.timeToBeatNormallyMinutes);
  const isPlaying = entry.status === "jogando-agora";
  const isPaused = entry.status === "pausados";
  const isCompleted = entry.status === "finalizados";
  const visual = STATUS_VISUAL[entry.status];
  const lastPlayedLabel =
    entry.sessionCount > 0 ? formatShortDatePtBr(entry.lastSessionDate) : null;
  const sessionCountLabel =
    entry.sessionCount > 0
      ? `${entry.sessionCount} ${entry.sessionCount === 1 ? "sessão" : "sessões"}`
      : null;
  const combinedTags = Array.from(
    new Set([...(entry.genres ?? []), ...(entry.themes ?? [])])
  );
  const visibleTags = combinedTags.slice(0, 2);

  const handleSelectStatus = (nextStatus: ShelfStatusSlug) => {
    if (nextStatus === "finalizados") {
      if (isCompleted && onEditCompletion) {
        onEditCompletion(entry);
        return;
      }
      if (onCompleteGame) {
        onCompleteGame(entry);
        return;
      }
    }
    if (nextStatus === "pausados" && onPauseGame) {
      onPauseGame(entry);
      return;
    }
    onMoveStatus?.(entry, nextStatus);
  };

  const entryDelay = Math.min(index * 0.035, 0.28);

  if (viewMode === "list") {
    return (
      <motion.article
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, delay: entryDelay, ease: "easeOut" }}
        data-testid={`shelf-card-${entry.id}`}
        className={`hud-panel relative flex flex-col gap-4 rounded-sm p-3.5 sm:flex-row sm:items-center ${
          menuOpen ? "z-30" : "z-0"
        }`}
      >
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-0 w-0.5 bg-gradient-to-b ${visual.accentBar}`}
        />

        <div className="flex min-w-0 flex-1 items-center gap-4">
          <button
            type="button"
            onClick={() => onOpenCampaignDrawer?.(entry)}
            aria-label={`Ver save slots de ${entry.title}`}
            className="group relative aspect-[3/4] w-16 shrink-0 overflow-hidden rounded-sm border border-white/10 bg-[#06070A] shadow-md transition-colors hover:border-[#38BDF8]/55 focus:outline-none focus:ring-1 focus:ring-[#38BDF8] sm:w-[70px]"
          >
            {entry.coverUrl ? (
              <img
                src={entry.coverUrl}
                alt={entry.title}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <div className="font-pixel flex h-full w-full items-center justify-center text-[9px] text-zinc-500">
                SEM CAPA
              </div>
            )}
          </button>

          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="font-pixel truncate text-base font-bold tracking-tight text-zinc-100 sm:text-lg">
              {entry.title}
            </h3>
            {entry.developer && (
              <p className="truncate text-xs text-zinc-400">
                {entry.developer}
              </p>
            )}

            <div className="font-hud-mono flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-zinc-400">
              {isCompleted ? (
                <>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#D8B4FE]">
                    <Trophy className="h-3 w-3 shrink-0 text-[#C084FC]" />
                    <span>
                      {completionYear
                        ? `${currentPlatformValue} • ${completionYear}`
                        : "Zerado"}
                    </span>
                  </span>
                  {!completionYear && (
                    <>
                      <span className="text-zinc-600">•</span>
                      {renderPlatformBadge()}
                    </>
                  )}
                </>
              ) : (
                renderPlatformBadge()
              )}
              {runCount > 1 && (
                <span className="font-hud-mono inline-flex items-center rounded-sm border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#D8B4FE]">
                  ↻ REPLAY ({runCount}x)
                </span>
              )}

              {totalTimeLabel ? (
                <>
                  <span className="text-zinc-600">•</span>
                  <span
                    className={`inline-flex items-center gap-1 tabular-nums ${
                      isPlaying ? "text-[#10B981]" : "text-zinc-200"
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    <span>{totalTimeLabel}</span>
                  </span>
                </>
              ) : isPlaying && !avgTimeLabel ? (
                <>
                  <span className="text-zinc-600">•</span>
                  <span className="text-zinc-500">Sem sessões</span>
                </>
              ) : null}

              {sessionCountLabel && (
                <>
                  <span className="text-zinc-600">•</span>
                  <span className="tabular-nums text-zinc-300">
                    {sessionCountLabel}
                  </span>
                </>
              )}

              {avgTimeLabel && (!totalTimeLabel || !isCompleted) && (
                <>
                  <span className="text-zinc-600">•</span>
                  <span
                    title="Tempo médio estimado para zerar"
                    className="inline-flex items-center gap-1 tabular-nums text-[#7DD3FC]"
                  >
                    <Hourglass className="h-3 w-3" />
                    <span>
                      {totalTimeLabel ? avgTimeLabel : `Média ${avgTimeLabel}`}
                    </span>
                  </span>
                </>
              )}

              {entry.releaseYear > 0 && (
                <>
                  <span className="text-zinc-600">•</span>
                  <span>{entry.releaseYear}</span>
                </>
              )}
            </div>

            {visibleTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                {visibleTags.map((tag) => (
                  <span
                    key={tag}
                    className="font-hud-mono rounded-sm border border-[#38BDF8]/25 bg-[#38BDF8]/10 px-1.5 py-0.5 text-[10px] text-[#BAE6FD]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {(lastPlayedLabel || checkpoint || isPlaying) && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5">
                {lastPlayedLabel && (
                  <p className="font-hud-mono text-[11px] text-zinc-400">
                    Jogado pela última vez em{" "}
                    <span className="text-zinc-200">{lastPlayedLabel}</span>
                  </p>
                )}
                {checkpoint ? (
                  <p
                    className={`line-clamp-2 flex items-center gap-1.5 border-l-2 pl-2 text-xs ${
                      isPaused
                        ? "rounded-r-md border-[#F59E0B]/80 bg-[#F59E0B]/[0.06] py-0.5 pr-2 text-[#FDE68A]"
                        : "border-[#8B5CF6]/70 text-zinc-300/90"
                    }`}
                  >
                    <BookmarkCheck
                      className={`h-3 w-3 shrink-0 ${
                        isPaused ? "text-[#FBBF24]" : "text-[#8B5CF6]"
                      }`}
                    />
                    {isPaused && (
                      <span className="font-hud-mono shrink-0 text-[10px] uppercase tracking-wider text-[#FBBF24]">
                        Onde parei:
                      </span>
                    )}
                    <span className="truncate">“{checkpoint}”</span>
                  </p>
                ) : isPlaying ? (
                  <p className="flex items-center gap-1.5 border-l-2 border-white/15 pl-2 text-xs italic text-zinc-500">
                    <BookmarkCheck className="h-3 w-3 shrink-0 text-zinc-500" />
                    <span>Sem checkpoint salvo ainda</span>
                  </p>
                ) : null}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
          {isCompleted ? (
            onEditCompletion ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => onEditCompletion(entry)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-3 py-2 text-xs font-semibold text-zinc-100 transition-colors hover:bg-[#8B5CF6]/25"
              >
                <Pencil className="h-3.5 w-3.5 text-[#C084FC]" />
                <span>Editar conclusão</span>
              </motion.button>
            ) : null
          ) : isPaused ? (
            <>
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => onOpenLogSession(entry)}
                className="hud-cut-sm inline-flex items-center justify-center gap-1.5 border border-[#F59E0B]/55 bg-[#F59E0B]/18 px-3.5 py-2 text-xs font-semibold text-[#FDE68A] transition-all hover:border-[#F59E0B]/80 hover:bg-[#F59E0B]/28"
              >
                <Play className="h-3.5 w-3.5 fill-current text-[#FBBF24]" />
                <span>Retomar</span>
              </motion.button>
              {onPauseGame && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  aria-label={`Editar checkpoint de ${entry.title}`}
                  title="Editar checkpoint de pausa"
                  onClick={() => onPauseGame(entry)}
                  className="inline-flex items-center justify-center rounded-lg border border-white/[0.1] bg-[#06070A] p-2 text-[#FBBF24] transition-colors hover:border-[#F59E0B]/50 hover:bg-[#F59E0B]/15"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </motion.button>
              )}
            </>
          ) : (
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => onOpenLogSession(entry)}
              className="hud-cut-sm inline-flex items-center justify-center gap-1.5 border border-[#38BDF8]/50 bg-[#38BDF8]/16 px-3.5 py-2 text-xs font-semibold text-white transition-all hover:border-[#38BDF8]/75 hover:bg-[#38BDF8]/26"
            >
              <Play className="h-3.5 w-3.5 fill-current text-[#38BDF8]" />
              <span>Registrar sessão</span>
            </motion.button>
          )}

          {(onMoveStatus || onCompleteGame || onPauseGame) && (
            <ShelfStatusMenu
              status={entry.status}
              onSelectStatus={handleSelectStatus}
              onOpenChange={setMenuOpen}
              placement="down"
              compact
            />
          )}
        </div>
      </motion.article>
    );
  }

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay: entryDelay, ease: "easeOut" }}
      data-testid={`shelf-card-${entry.id}`}
      className={`group/shelf relative flex h-full flex-col rounded-md border border-white/[0.08] bg-[#0D1017] transition-all ${visual.hoverBorder} ${visual.hoverShadow} ${
        menuOpen ? "z-30" : "z-0"
      }`}
    >
      {/* Linha de acento no topo */}
      <div
        aria-hidden="true"
        className={`h-[2px] w-full rounded-t-md bg-gradient-to-r ${visual.accentBar} opacity-80`}
      />

      <div className="flex flex-1 flex-col p-3.5">
        <div className="flex flex-1 gap-3.5">
          {/* Capa acompanhando a altura do card */}
          <button
            type="button"
            onClick={() => onOpenCampaignDrawer?.(entry)}
            aria-label={`Ver save slots de ${entry.title}`}
            className="group relative self-stretch w-24 min-h-[124px] shrink-0 overflow-hidden rounded-sm border border-white/15 bg-[#06070A] shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            {entry.coverUrl ? (
              <img
                src={entry.coverUrl}
                alt={entry.title}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <div className="font-pixel flex h-full w-full items-center justify-center bg-[#0D1017] text-[9px] text-zinc-500">
                SEM CAPA
              </div>
            )}
          </button>

          {/* Coluna direita proporcional com justify-between */}
          <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
            {/* Cabeçalho: status + plataforma + replay | tempo + ano + Ver campanha */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`font-hud-mono inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${visual.pillClass}`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${visual.dotClass}`}
                  />
                  {visual.label}
                </span>
                {renderPlatformBadge()}
                {runCount > 1 && (
                  <span className="font-hud-mono inline-flex items-center rounded-sm border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#D8B4FE]">
                    ↻ REPLAY ({runCount}x)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {totalTimeLabel ? (
                  <span
                    className={`font-hud-mono inline-flex items-center gap-1 text-[10px] tabular-nums ${
                      isPlaying ? "text-[#10B981]" : "text-zinc-300"
                    }`}
                  >
                    <Clock className="h-3 w-3 text-[#38BDF8]" />
                    <span>{totalTimeLabel}</span>
                  </span>
                ) : isPlaying && !avgTimeLabel ? (
                  <span className="font-hud-mono text-[10px] text-zinc-500">
                    Sem sessões
                  </span>
                ) : null}

                {avgTimeLabel && (
                  <span
                    title="Tempo médio estimado para zerar"
                    className="font-hud-mono inline-flex items-center gap-1 text-[10px] tabular-nums text-[#7DD3FC]"
                  >
                    <Hourglass className="h-3 w-3" />
                    <span>
                      {totalTimeLabel ? avgTimeLabel : `Média ${avgTimeLabel}`}
                    </span>
                  </span>
                )}

                {entry.releaseYear > 0 && (
                  <span className="font-hud-mono text-[11px] tabular-nums text-zinc-400">
                    {entry.releaseYear}
                  </span>
                )}

                {onOpenCampaignDrawer && (
                  <button
                    type="button"
                    onClick={() => onOpenCampaignDrawer(entry)}
                    className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-[#8B5CF6]/40 bg-[#8B5CF6]/12 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#E9D5FF] transition-colors hover:border-[#8B5CF6]/70 hover:bg-[#8B5CF6]/25"
                  >
                    <span>Ver campanha</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Título, estúdio e metadados */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => onOpenCampaignDrawer?.(entry)}
                className="block w-full text-left focus:outline-none"
              >
                <h3
                  title={entry.title}
                  className="font-pixel truncate text-sm sm:text-base font-bold text-zinc-100 transition-colors hover:text-[#38BDF8]"
                >
                  {entry.title}
                </h3>
              </button>

              <div className="font-hud-mono flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-400">
                {entry.developer && (
                  <span className="truncate text-zinc-300/90" title={entry.developer}>
                    {entry.developer}
                  </span>
                )}
                {sessionCountLabel && (
                  <>
                    <span className="text-zinc-600">•</span>
                    <span className="tabular-nums text-zinc-300">
                      {sessionCountLabel}
                    </span>
                  </>
                )}
                {lastPlayedLabel && (
                  <>
                    <span className="text-zinc-600">•</span>
                    <span title={`Jogado pela última vez em ${lastPlayedLabel}`}>
                      Jogado pela última vez em{" "}
                      <span className="text-zinc-200">{lastPlayedLabel}</span>
                    </span>
                  </>
                )}
              </div>

              {visibleTags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {visibleTags.map((tag) => (
                    <span
                      key={tag}
                      className="font-hud-mono rounded-sm border border-[#38BDF8]/25 bg-[#38BDF8]/10 px-1.5 py-0.5 text-[10px] text-[#BAE6FD]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Checkpoint / Onde parei + Ações */}
            <div className="space-y-2">
              {checkpoint ? (
                <div
                  className={`flex items-start gap-2 border-l-2 pl-2.5 ${
                    isPaused
                      ? "rounded-r-md border-[#F59E0B]/80 bg-[#F59E0B]/[0.06] py-1 pr-2"
                      : "border-[#8B5CF6]/70"
                  }`}
                >
                  <BookmarkCheck
                    className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                      isPaused ? "text-[#FBBF24]" : "text-[#8B5CF6]"
                    }`}
                  />
                  {isPaused ? (
                    <div className="min-w-0">
                      <span className="font-hud-mono block text-[10px] uppercase tracking-wider text-[#FBBF24]">
                        Onde parei
                      </span>
                      <p
                        className="line-clamp-2 text-xs leading-relaxed text-[#FDE68A]"
                        title={checkpoint}
                      >
                        “{checkpoint}”
                      </p>
                    </div>
                  ) : (
                    <p
                      className="line-clamp-2 text-xs leading-relaxed text-zinc-200/95"
                      title={checkpoint}
                    >
                      “{checkpoint}”
                    </p>
                  )}
                </div>
              ) : isPlaying ? (
                <div className="flex items-center gap-2 border-l-2 border-white/15 pl-2.5">
                  <BookmarkCheck className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                  <p className="truncate text-xs italic text-zinc-500">
                    Sem checkpoint salvo ainda
                  </p>
                </div>
              ) : null}

              <div className="flex min-w-0 items-center justify-between gap-2 pt-0.5">
                {isCompleted ? (
                  onEditCompletion ? (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      aria-label="Editar conclusão"
                      title="Editar conclusão"
                      onClick={() => onEditCompletion(entry)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-3 py-1.5 text-[11px] font-semibold text-zinc-100 transition-colors hover:border-[#8B5CF6]/70 hover:bg-[#8B5CF6]/25"
                    >
                      <Pencil className="h-3 w-3 shrink-0 text-[#C084FC]" />
                      <span>Editar</span>
                    </motion.button>
                  ) : (
                    <span />
                  )
                ) : isPaused ? (
                  <div className="flex items-center gap-1.5">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => onOpenLogSession(entry)}
                      className="hud-cut-sm inline-flex items-center justify-center gap-1 border border-[#F59E0B]/55 bg-[#F59E0B]/18 px-3 py-1.5 text-[11px] font-semibold text-[#FDE68A] transition-colors hover:border-[#F59E0B]/80 hover:bg-[#F59E0B]/28"
                    >
                      <Play className="h-3 w-3 shrink-0 fill-current text-[#FBBF24]" />
                      <span>Retomar</span>
                    </motion.button>
                    {onPauseGame && (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        aria-label={`Editar checkpoint de ${entry.title}`}
                        title="Editar checkpoint de pausa"
                        onClick={() => onPauseGame(entry)}
                        className="inline-flex shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-[#06070A]/90 p-1.5 text-[#FBBF24] transition-colors hover:border-[#F59E0B]/50 hover:bg-[#F59E0B]/15"
                      >
                        <Pencil className="h-3 w-3" />
                      </motion.button>
                    )}
                  </div>
                ) : (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    aria-label="Registrar sessão"
                    onClick={() => onOpenLogSession(entry)}
                    className="hud-cut-sm inline-flex items-center justify-center gap-1 border border-[#38BDF8]/45 bg-[#38BDF8]/16 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:border-[#38BDF8]/75 hover:bg-[#38BDF8]/26"
                  >
                    <Play className="h-3 w-3 shrink-0 fill-current text-[#38BDF8]" />
                    <span>Sessão</span>
                  </motion.button>
                )}

                {(onMoveStatus || onCompleteGame || onPauseGame) && (
                  <ShelfStatusMenu
                    status={entry.status}
                    onSelectStatus={handleSelectStatus}
                    onOpenChange={setMenuOpen}
                    placement="up"
                    compact
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
