import { useMemo, useState } from "react";
import { Link } from "react-router";
import { motion } from "motion/react";
import { ArrowRight, Users } from "lucide-react";
import type {
  AnalyticsDto,
  FriendActivityDto,
  PlayerProfileDto,
  PlayerProgressionSummary,
  ShelfEntryDto,
} from "../../shared/api/types";
import { computeProgressionFromShelf } from "../../shared/lib/rankProgression";
import { RankCatalogModal } from "../../shared/ui/RankCatalogModal";
import { CampaignDrawer } from "../sessions";
import { CompleteGameModal } from "../shelf";
import { ActiveCampaignStage } from "./components/ActiveCampaignStage";
import { BacklogShelfDeck } from "./components/BacklogShelfDeck";
import { HomeEmptyOnboarding } from "./components/HomeEmptyOnboarding";
import { HomeHeroStage } from "./components/HomeHeroStage";
import { buildDailyActivityMap } from "../../shared/lib/activityStats";
import { HomeTelemetryHub } from "./components/HomeTelemetryHub";

export interface HomePageProps {
  player: PlayerProfileDto;
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  friends: FriendActivityDto[];
  progression?: PlayerProgressionSummary | null;
  isShelfLoading?: boolean;
  onRegisterSession: (
    entryId: string,
    payload: {
      percentageReached: number;
      minutesPlayed: number | null;
      note: string | null;
    }
  ) => Promise<void>;
  onStartGame: (entryId: string) => Promise<void>;
  onCompleteGame?: (
    entryId: string,
    payload: {
      completedMainStory: boolean;
      completed100Percent: boolean;
      completionYear: number | null;
      platform?: string;
    }
  ) => Promise<void>;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  onOpenCommandPalette?: () => void;
}

const pageVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.06 } },
};

const sectionVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.24, ease: "easeOut" as const },
  },
};

export function HomePage({
  player,
  shelf,
  analytics,
  friends,
  progression,
  isShelfLoading = false,
  onRegisterSession,
  onStartGame,
  onCompleteGame,
  onOpenLogSession,
  onOpenCommandPalette,
}: HomePageProps) {
  const isNewView = !isShelfLoading && shelf.length === 0;
  const [selectedActiveId, setSelectedActiveId] = useState<string | null>(null);
  const [drawerEntry, setDrawerEntry] = useState<ShelfEntryDto | null>(null);
  const [completeTarget, setCompleteTarget] = useState<ShelfEntryDto | null>(null);
  const [rankModalOpen, setRankModalOpen] = useState(false);
  const [rouletteTrigger, setRouletteTrigger] = useState(0);

  const playingNow = useMemo(
    () => shelf.filter((s) => s.status === "jogando-agora"),
    [shelf]
  );
  const paused = useMemo(
    () => shelf.filter((s) => s.status === "pausados"),
    [shelf]
  );
  const wantToPlay = useMemo(
    () => shelf.filter((s) => s.status === "quero-jogar"),
    [shelf]
  );

  const spotlightEntry = useMemo(
    () =>
      playingNow.find((item) => item.id === selectedActiveId) ??
      playingNow[0] ??
      null,
    [playingNow, selectedActiveId]
  );

  const effectiveProgression = useMemo(
    () =>
      progression ??
      (isShelfLoading ? null : computeProgressionFromShelf(shelf)),
    [isShelfLoading, progression, shelf]
  );

  const { last7, streakDays } = useMemo(
    () => buildDailyActivityMap(analytics, shelf),
    [analytics, shelf]
  );

  const friendEvents = useMemo(
    () =>
      friends
        .filter((f) => f.isFriend && Boolean(f.currentGameTitle))
        .slice(0, 3),
    [friends]
  );
  const activeDrawerEntry = useMemo(() => {
    if (!drawerEntry) return null;
    return shelf.find((item) => item.id === drawerEntry.id) ?? drawerEntry;
  }, [drawerEntry, shelf]);

  return (
    <>
      <motion.div
        variants={pageVariants}
        initial="hidden"
        animate="visible"
        className="space-y-8 pb-8"
      >
        {/* 1. Command Center Hero + Rank Card + Live Telemetry Strip */}
        <motion.div variants={sectionVariants}>
          <HomeHeroStage
            player={player}
            shelf={shelf}
            analytics={analytics}
            progression={effectiveProgression}
            spotlightEntry={spotlightEntry}
            streakDays={streakDays}
            isNewView={isNewView}
            isLoading={isShelfLoading}
            onOpenRankModal={() => {
              if (effectiveProgression) setRankModalOpen(true);
            }}
          />
        </motion.div>

        {isShelfLoading && shelf.length === 0 ? null : isNewView ? (
          <motion.div variants={sectionVariants}>
            <HomeEmptyOnboarding
              friends={friends}
              onOpenCommandPalette={onOpenCommandPalette}
            />
          </motion.div>
        ) : (
          <>
            {/* 2. Primary Interactive Stage: Active Campaign (7 cols) + Telemetry Hub (5 cols) */}
            <motion.div
              variants={sectionVariants}
              className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch"
            >
              <div className="xl:col-span-7 flex flex-col">
                <ActiveCampaignStage
                  playingNow={playingNow}
                  pausedCount={paused.length}
                  analytics={analytics}
                  selectedId={spotlightEntry?.id ?? null}
                  onSelectId={setSelectedActiveId}
                  onRegisterSession={onRegisterSession}
                  onOpenLogSession={onOpenLogSession}
                  onOpenCampaignDrawer={setDrawerEntry}
                  onRequestComplete={
                    onCompleteGame ? (entry) => setCompleteTarget(entry) : undefined
                  }
                  hasQueueGames={wantToPlay.length > 0}
                  onPickRandomFromQueue={() => {
                    setRouletteTrigger((n) => n + 1);
                  }}
                />
              </div>

              <div className="xl:col-span-5 flex flex-col">
                <HomeTelemetryHub
                  shelf={shelf}
                  analytics={analytics}
                  last7={last7}
                  streakDays={streakDays}
                  onOpenCampaignDrawer={setDrawerEntry}
                />
              </div>
            </motion.div>

            {/* 3. Próximos da Fila (Quero Jogar / Pausados + Roleta) */}
            <motion.div variants={sectionVariants}>
              <BacklogShelfDeck
                wantToPlay={wantToPlay}
                playingNow={playingNow}
                paused={paused}
                onStartGame={onStartGame}
                onOpenLogSession={onOpenLogSession}
                onOpenCampaignDrawer={setDrawerEntry}
                externalSpinTrigger={rouletteTrigger}
              />
            </motion.div>

            {/* 4. Ticker Curto de Amigos (1 faixa) */}
            {friendEvents.length > 0 && (
              <motion.div variants={sectionVariants}>
                <div
                  data-testid="home-friends-ticker"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#111622] px-4 py-2.5"
                >
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="font-hud-mono inline-flex shrink-0 items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-[#38BDF8]">
                      <Users className="h-3.5 w-3.5" />
                      <span>Amigos</span>
                    </span>

                    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-300">
                      {friendEvents.map((friend, idx) => (
                        <span
                          key={friend.id}
                          className="inline-flex items-center gap-1.5 truncate"
                        >
                          {idx > 0 && (
                            <span
                              aria-hidden="true"
                              className="text-zinc-600 select-none"
                            >
                              •
                            </span>
                          )}
                          <span className="font-semibold text-zinc-100">
                            {friend.displayName}
                          </span>
                          <span className="text-zinc-400">
                            {friend.currentGameTitle}
                          </span>
                          {friend.lastActivityText && (
                            <span className="font-hud-mono text-[10px] text-zinc-500">
                              · {friend.lastActivityText}
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>

                  <Link
                    to="/perfil#amigos"
                    className="font-hud-mono inline-flex shrink-0 items-center gap-1 text-[11px] text-zinc-400 transition-colors hover:text-[#38BDF8]"
                  >
                    <span>Amigos</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </motion.div>
            )}
          </>
        )}
      </motion.div>

      {/* Modals & Drawers */}
      {effectiveProgression && (
        <RankCatalogModal
          open={rankModalOpen}
          onOpenChange={setRankModalOpen}
          progression={effectiveProgression}
        />
      )}

      {activeDrawerEntry && (
        <CampaignDrawer
          entry={activeDrawerEntry}
          open={Boolean(activeDrawerEntry)}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setDrawerEntry(null);
          }}
          onOpenLogSession={
            onOpenLogSession
              ? (entry) => {
                  setDrawerEntry(null);
                  onOpenLogSession(entry);
                }
              : undefined
          }
        />
      )}

      {onCompleteGame && completeTarget && (
        <CompleteGameModal
          entry={completeTarget}
          open={Boolean(completeTarget)}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setCompleteTarget(null);
          }}
          onConfirm={async (entry, payload) => {
            await onCompleteGame(entry.id, {
              completedMainStory: true,
              completed100Percent: false,
              completionYear: payload.completionYear,
              platform: payload.platform,
            });
          }}
        />
      )}
    </>
  );
}
