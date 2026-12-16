import { Link } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  Award,
  Compass,
  Flame,
  Gamepad2,
  Library,
  Radio,
  Search,
  Sparkles,
  TrendingUp,
  Zap,
} from "lucide-react";
import type {
  AnalyticsDto,
  PlayerProfileDto,
  PlayerProgressionSummary,
  ShelfEntryDto,
} from "../../../shared/api/types";
import {
  computeRankProgressRatio,
  resolveRankCatalogItem,
} from "../../../shared/constants/ranks";
import {
  formatDurationCompact,
  formatHoursDecimal,
  getFirstName,
} from "../../../shared/lib/formatters";

export interface HomeHeroStageProps {
  player: PlayerProfileDto;
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  progression: PlayerProgressionSummary;
  spotlightEntry: ShelfEntryDto | null;
  streakDays: number;
  isNewView: boolean;
  onOpenCommandPalette?: () => void;
  onOpenRankModal: () => void;
}

export function HomeHeroStage({
  player,
  shelf,
  analytics,
  progression,
  spotlightEntry,
  streakDays,
  isNewView,
  onOpenCommandPalette,
  onOpenRankModal,
}: HomeHeroStageProps) {
  const firstName = getFirstName(player.displayName);
  const playingNowCount = shelf.filter((s) => s.status === "jogando-agora").length;
  const pausedCount = shelf.filter((s) => s.status === "pausados").length;
  const wantToPlayCount = shelf.filter((s) => s.status === "quero-jogar").length;
  const completedCount = shelf.filter((s) => s.status === "finalizados").length;

  const heroCoverUrl =
    spotlightEntry?.coverUrl ??
    shelf.find((entry) => Boolean(entry.coverUrl))?.coverUrl ??
    null;

  const totalMinutes =
    analytics.totalMinutes > 0
      ? analytics.totalMinutes
      : shelf.reduce((acc, item) => acc + item.totalMinutes, 0);

  const avgMinutes =
    analytics.averageMinutesPerSession > 0
      ? analytics.averageMinutesPerSession
      : analytics.totalSessions > 0
        ? Math.round(totalMinutes / analytics.totalSessions)
        : 0;

  const todayMinutes = analytics.todaySummary.totalMinutes;
  const yesterdayMinutes = analytics.yesterdaySummary.totalMinutes;
  const deltaMinutes = todayMinutes - yesterdayMinutes;

  const greetingText = isNewView
    ? `Bem-vindo, ${firstName}! Sua estante está vazia.`
    : todayMinutes > 0
      ? `Hoje você já registrou ${formatHoursDecimal(todayMinutes)} de campanha.`
      : "Você ainda não registrou nenhuma sessão hoje — escolha uma campanha abaixo para continuar.";

  const currentRank = resolveRankCatalogItem(progression.rankTier);
  const progressPct = Math.round(computeRankProgressRatio(progression) * 100);
  const formattedXp = new Intl.NumberFormat("pt-BR").format(progression.totalXp);

  return (
    <section
      data-testid="home-hero-stage"
      className="hud-panel hud-brackets relative overflow-hidden rounded-sm p-5 sm:p-7 shadow-2xl"
    >
      {/* Dynamic Ambient Cover Backdrop */}
      <AnimatePresence mode="wait">
        {!isNewView && heroCoverUrl && (
          <motion.div
            key={heroCoverUrl}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
          >
            <img
              src={heroCoverUrl}
              alt=""
              className="h-full w-full scale-125 object-cover blur-3xl opacity-25 saturate-150"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Atmospheric gradient & subtle HUD scanlines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#06070A]/94 via-[#06070A]/80 to-[#0B1020]/90"
      />
      <div
        aria-hidden="true"
        className="hud-scanline-overlay pointer-events-none absolute inset-0 opacity-60"
      />
      <motion.div
        aria-hidden="true"
        animate={{ opacity: [0.28, 0.52, 0.28], scale: [1, 1.06, 1] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-[#38BDF8]/15 blur-3xl"
      />
      <motion.div
        aria-hidden="true"
        animate={{ opacity: [0.2, 0.42, 0.2], scale: [1, 1.08, 1] }}
        transition={{ duration: 8.5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
        className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-[#8B5CF6]/15 blur-3xl"
      />

      <div className="relative z-10 flex flex-col gap-6">
        {/* Top Row: Identity + Interactive Rank Card */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-[#10B981]/35 bg-[#10B981]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-[#6EE7B7]">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#10B981]" />
                </span>
                PAINEL ATIVO // @{player.username}
              </span>

              {streakDays > 0 && !isNewView && (
                <span className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#FCD34D]">
                  <Flame className="h-3 w-3 text-[#F59E0B]" />
                  {streakDays} {streakDays === 1 ? "dia seguido" : "dias seguidos"}
                </span>
              )}

              {analytics.dominantGenre && !isNewView && (
                <span className="font-hud-mono hidden sm:inline-flex items-center gap-1 rounded-sm border border-white/[0.1] bg-[#06070A]/75 px-2 py-0.5 text-[10px] uppercase tracking-wider text-zinc-300">
                  <Sparkles className="h-3 w-3 text-[#8B5CF6]" />
                  Foco: {analytics.dominantGenre}
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              <h1 className="font-pixel text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-zinc-100 leading-[1.08]">
                Olá,{" "}
                <span className="bg-gradient-to-r from-white via-[#7DD3FC] to-[#C4B5FD] bg-clip-text text-transparent">
                  {firstName}
                </span>
              </h1>
              <p className="text-sm sm:text-[15px] text-zinc-300 max-w-2xl leading-relaxed">
                {greetingText}
              </p>
            </div>

            {/* Quick Action Command Dock */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {onOpenCommandPalette && (
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={onOpenCommandPalette}
                  className="hud-cut-sm hud-shimmer font-hud-mono inline-flex items-center gap-2 border border-[#38BDF8]/70 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#38BDF8]/30 hud-glow-cyan"
                >
                  <Search className="h-3.5 w-3.5 text-[#38BDF8]" />
                  <span>Registrar Jogatina</span>
                  <kbd className="hidden sm:inline rounded border border-[#38BDF8]/35 bg-[#06070A]/80 px-1.5 py-0.5 text-[10px] text-[#7DD3FC]">
                    Ctrl+K
                  </kbd>
                </motion.button>
              )}

              <Link
                to="/estante/jogando-agora"
                className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-white/[0.1] bg-[#06070A]/80 px-3 py-2 text-[11px] font-medium text-zinc-200 transition-all hover:border-[#10B981]/50 hover:text-white"
              >
                <Library className="h-3.5 w-3.5 text-[#10B981]" />
                <span>Estante</span>
              </Link>

              <Link
                to="/catalogo"
                className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-white/[0.1] bg-[#06070A]/80 px-3 py-2 text-[11px] font-medium text-zinc-200 transition-all hover:border-[#38BDF8]/50 hover:text-white"
              >
                <Compass className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span>Catálogo</span>
              </Link>

              <Link
                to="/feed"
                className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-white/[0.1] bg-[#06070A]/80 px-3 py-2 text-[11px] font-medium text-zinc-200 transition-all hover:border-[#8B5CF6]/50 hover:text-white"
              >
                <Radio className="h-3.5 w-3.5 text-[#8B5CF6]" />
                <span>Feed</span>
              </Link>
            </div>
          </div>

          {/* Interactive Rank & Progression Card */}
          <motion.button
            type="button"
            onClick={onOpenRankModal}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.99 }}
            data-testid="home-rank-card"
            className="xl:col-span-5 group w-full rounded-sm border border-white/[0.1] bg-[#06070A]/80 p-4 text-left backdrop-blur-sm transition-colors hover:border-[#38BDF8]/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <div className="flex items-center gap-3.5">
              <motion.div
                whileHover={{ rotate: [-2, 3, 0], scale: 1.06 }}
                transition={{ duration: 0.35 }}
                className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-sm border border-[#38BDF8]/25 bg-[#0D1017]/90 p-1.5"
              >
                <img
                  src={currentRank.badgeSrc}
                  alt={`Badge ${currentRank.title}`}
                  className="h-full w-full object-contain drop-shadow-[0_0_14px_rgba(56,189,248,0.35)]"
                />
              </motion.div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-hud-mono inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-[#38BDF8]">
                    <Award className="h-3 w-3" />
                    Patente {progression.rankTier}/{progression.maxRankTier}
                  </span>
                  <span className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-2 py-0.5 text-[10px] font-bold tabular-nums text-[#E9D5FF]">
                    <Zap className="h-3 w-3 text-[#C084FC]" />
                    {formattedXp} XP
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-pixel truncate text-xl font-bold text-white leading-none">
                    {currentRank.title}
                  </p>
                  <span className="font-hud-mono inline-flex items-center gap-0.5 text-[10px] text-zinc-400 transition-colors group-hover:text-[#38BDF8]">
                    <span>Ver níveis</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between font-hud-mono text-[10px] text-zinc-400">
                    <span className="truncate">
                      {progression.nextRankTitle
                        ? `Próxima: ${progression.nextRankTitle}`
                        : "Evolução máxima atingida"}
                    </span>
                    <span className="tabular-nums text-[#7DD3FC]">
                      {progressPct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(4, progressPct)}%` }}
                      transition={{ duration: 0.75, ease: "easeOut" }}
                      className="hud-shimmer h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#8B5CF6] to-[#10B981]"
                    />
                  </div>
                </div>
              </div>
            </div>
          </motion.button>
        </div>

        {/* Live Telemetry Strip */}
        {!isNewView && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 border-t border-white/[0.08] pt-4">
            {/* Sessão de hoje */}
            <motion.div
              whileHover={{ y: -2 }}
              className="rounded-sm border border-white/[0.07] border-l-2 border-l-[#38BDF8] bg-[#06070A]/75 px-3.5 py-3 transition-colors hover:border-[#38BDF8]/35"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                  Sessão de hoje
                </h2>
                {todayMinutes > 0 && deltaMinutes >= 0 && yesterdayMinutes > 0 && (
                  <span className="font-hud-mono inline-flex items-center gap-0.5 text-[10px] text-[#10B981]">
                    <TrendingUp className="h-2.5 w-2.5" />+
                    {formatDurationCompact(deltaMinutes)}
                  </span>
                )}
              </div>
              <p className="font-pixel text-2xl font-bold text-[#38BDF8] mt-1 tabular-nums leading-none">
                {formatHoursDecimal(todayMinutes)}
              </p>
              <p className="truncate text-[11px] text-zinc-400 mt-1.5">
                {analytics.todaySummary.gameTitles.length > 0
                  ? analytics.todaySummary.gameTitles.join(", ")
                  : "Nenhuma sessão registrada hoje"}
              </p>
            </motion.div>

            {/* Sessão de ontem */}
            <motion.div
              whileHover={{ y: -2 }}
              className="rounded-sm border border-white/[0.07] border-l-2 border-l-[#8B5CF6] bg-[#06070A]/75 px-3.5 py-3 transition-colors hover:border-[#8B5CF6]/35"
            >
              <h2 className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                Sessão de ontem
              </h2>
              <p className="font-pixel text-2xl font-bold text-[#C4B5FD] mt-1 tabular-nums leading-none">
                {formatHoursDecimal(yesterdayMinutes)}
              </p>
              <p className="truncate text-[11px] text-zinc-400 mt-1.5">
                {analytics.yesterdaySummary.gameTitles.length > 0
                  ? analytics.yesterdaySummary.gameTitles.join(", ")
                  : "Nenhuma sessão registrada ontem"}
              </p>
            </motion.div>

            {/* Em andamento */}
            <motion.div whileHover={{ y: -2 }}>
              <Link
                to="/estante/jogando-agora"
                className="block h-full rounded-sm border border-white/[0.07] border-l-2 border-l-[#10B981] bg-[#06070A]/75 px-3.5 py-3 transition-colors hover:border-[#10B981]/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                    Em andamento
                  </p>
                  <Gamepad2 className="h-3 w-3 text-[#10B981]/80" />
                </div>
                <p className="font-pixel text-2xl font-bold text-[#10B981] mt-1 tabular-nums leading-none">
                  {playingNowCount}{" "}
                  <span className="font-hud-mono text-[11px] font-normal text-zinc-400">
                    {playingNowCount === 1 ? "campanha" : "campanhas"}
                  </span>
                </p>
                <p className="truncate text-[11px] text-zinc-400 mt-1.5">
                  {pausedCount > 0
                    ? `${pausedCount} ${pausedCount === 1 ? "pausado" : "pausados"} • `
                    : ""}
                  {wantToPlayCount} na fila • {completedCount}{" "}
                  {completedCount === 1 ? "zerado" : "zerados"}
                </p>
              </Link>
            </motion.div>

            {/* Histórico total */}
            <motion.div
              whileHover={{ y: -2 }}
              className="rounded-sm border border-white/[0.07] border-l-2 border-l-white/30 bg-[#06070A]/75 px-3.5 py-3 transition-colors hover:border-white/25"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                  Histórico total
                </p>
                {avgMinutes > 0 && (
                  <span className="font-hud-mono text-[10px] text-zinc-400 tabular-nums">
                    ~{formatDurationCompact(avgMinutes)}/sessão
                  </span>
                )}
              </div>
              <p className="font-pixel text-2xl font-bold text-zinc-100 mt-1 tabular-nums leading-none">
                {totalMinutes > 0 ? formatDurationCompact(totalMinutes) : "0m"}
              </p>
              <p className="truncate text-[11px] text-zinc-400 mt-1.5">
                {analytics.totalSessions}{" "}
                {analytics.totalSessions === 1
                  ? "sessão registrada"
                  : "sessões registradas"}
              </p>
            </motion.div>
          </div>
        )}
      </div>
    </section>
  );
}
