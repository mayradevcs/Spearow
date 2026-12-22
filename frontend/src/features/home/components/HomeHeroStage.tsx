import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Award, Flame, Sparkles, Zap } from "lucide-react";
import type {
  AnalyticsDto,
  PlayerProfileDto,
  PlayerProgressionSummary,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { resolveRankCatalogItem } from "../../../shared/constants/ranks";
import {
  formatHoursDecimal,
  getFirstName,
} from "../../../shared/lib/formatters";
import {
  computeRankProgressRatio,
  formatXp,
} from "../../../shared/lib/rankProgression";
import { HomeHeroTelemetryStrip } from "./HomeHeroTelemetryStrip";

export interface HomeHeroStageProps {
  player: PlayerProfileDto;
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  progression: PlayerProgressionSummary | null;
  spotlightEntry: ShelfEntryDto | null;
  streakDays: number;
  isNewView: boolean;
  isLoading?: boolean;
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
  isLoading = false,
  onOpenRankModal,
}: HomeHeroStageProps) {
  const firstName = getFirstName(player.displayName);
  const heroCoverUrl =
    spotlightEntry?.coverUrl ??
    shelf.find((entry) => Boolean(entry.coverUrl))?.coverUrl ??
    null;

  const todayMinutes = analytics.todaySummary.totalMinutes;
  const greetingText = isNewView
    ? `Bem-vindo, ${firstName}! Sua estante está vazia.`
    : todayMinutes > 0
      ? `Hoje você já registrou ${formatHoursDecimal(todayMinutes)} de campanha.`
      : "Você ainda não registrou nenhuma sessão hoje — escolha uma campanha abaixo para continuar.";

  const currentRank = progression
    ? resolveRankCatalogItem(progression.rankTier)
    : null;
  const progressPct = progression
    ? Math.round(computeRankProgressRatio(progression) * 100)
    : 0;
  const formattedXp = progression ? formatXp(progression.totalXp) : "";

  return (
    <section
      data-testid="home-hero-stage"
      className="relative overflow-hidden rounded-lg border border-white/10 bg-[#111622] p-5 sm:p-7"
    >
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

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#111622]/94 via-[#111622]/85 to-[#111622]/92"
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
        transition={{
          duration: 8.5,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 1,
        }}
        className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-[#8B5CF6]/15 blur-3xl"
      />

      <div className="relative z-10 flex flex-col gap-6">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-[#10B981]/35 bg-[#10B981]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-[#6EE7B7]">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#10B981]" />
                </span>
                @{player.username}
              </span>

              {streakDays > 0 && !isNewView && (
                <span className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#FCD34D]">
                  <Flame className="h-3 w-3 text-[#F59E0B]" />
                  {streakDays}{" "}
                  {streakDays === 1 ? "dia seguido" : "dias seguidos"}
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
              <h1 className="font-sans text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-zinc-100 leading-[1.08]">
                Olá,{" "}
                <span className="bg-gradient-to-r from-white via-[#7DD3FC] to-[#C4B5FD] bg-clip-text text-transparent">
                  {firstName}
                </span>
              </h1>
              {isLoading && shelf.length === 0 ? (
                <div
                  aria-hidden="true"
                  className="mt-1 h-5 w-72 max-w-full rounded bg-white/[0.06] animate-pulse"
                />
              ) : (
                <p className="text-sm sm:text-[15px] text-zinc-300 max-w-2xl leading-relaxed">
                  {greetingText}
                </p>
              )}
            </div>
          </div>

          {progression && currentRank ? (
            <motion.button
              type="button"
              onClick={onOpenRankModal}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.99 }}
              data-testid="home-rank-card"
              className="xl:col-span-5 group w-full rounded-lg bg-[#161C2B] p-4 text-left transition-colors hover:bg-[#1b2234] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <div className="flex items-center gap-3.5">
                <motion.div
                  whileHover={{ rotate: [-2, 3, 0], scale: 1.06 }}
                  transition={{ duration: 0.35 }}
                  className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-[#111622] p-1.5"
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
          ) : (
            <div
              data-testid="home-rank-card-skeleton"
              aria-hidden="true"
              className="xl:col-span-5 w-full rounded-lg bg-[#161C2B] p-4"
            >
              <div className="flex items-center gap-3.5 animate-pulse">
                <div className="h-16 w-16 shrink-0 rounded-md bg-white/[0.06]" />
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-3 w-24 rounded bg-white/[0.06]" />
                    <div className="h-4 w-16 rounded bg-white/[0.06]" />
                  </div>
                  <div className="h-5 w-32 rounded bg-white/[0.08]" />
                  <div className="h-1.5 w-full rounded-full bg-white/[0.06]" />
                </div>
              </div>
            </div>
          )}
        </div>

        {isLoading && shelf.length === 0 ? (
          <div
            aria-hidden="true"
            className="grid grid-cols-2 lg:grid-cols-4 gap-3 border-t border-white/[0.08] pt-4"
          >
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="h-[88px] rounded-lg border-l-2 border-l-white/15 bg-[#161C2B] px-3.5 py-3 animate-pulse"
              >
                <div className="h-2.5 w-20 rounded bg-white/[0.06]" />
                <div className="mt-2.5 h-6 w-14 rounded bg-white/[0.08]" />
                <div className="mt-2 h-2.5 w-28 rounded bg-white/[0.05]" />
              </div>
            ))}
          </div>
        ) : (
          !isNewView && (
            <HomeHeroTelemetryStrip shelf={shelf} analytics={analytics} />
          )
        )}
      </div>
    </section>
  );
}
