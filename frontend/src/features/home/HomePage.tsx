import { useMemo, useState } from "react";
import { motion } from "motion/react";
import type {
  AnalyticsDto,
  FriendActivityDto,
  PlayerProfileDto,
  PlayerProgressionSummary,
  ShelfEntryDto,
} from "../../shared/api/types";
import { computeProgressionFromShelf } from "../../shared/constants/ranks";
import { ProfileRankModal } from "../profile/components/ProfileRankModal";
import { CampaignDrawer } from "../sessions";
import { CompleteGameModal } from "../shelf/components/CompleteGameModal";
import { ActiveCampaignStage } from "./components/ActiveCampaignStage";
import { BacklogShelfDeck } from "./components/BacklogShelfDeck";
import { HomeDiscoveryCommunity } from "./components/HomeDiscoveryCommunity";
import { HomeEmptyOnboarding } from "./components/HomeEmptyOnboarding";
import { HomeHeroStage } from "./components/HomeHeroStage";
import {
  buildDailyActivityMap,
  HomeTelemetryHub,
} from "./components/HomeTelemetryHub";

export interface HomePageProps {
  player: PlayerProfileDto;
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  friends: FriendActivityDto[];
  progression?: PlayerProgressionSummary | null;
  onRegisterSession: (
    entryId: string,
    payload: {
      percentageReached: number;
      minutesPlayed: number | null;
      note: string | null;
    }
  ) => Promise<void>;
  onStartGame: (entryId: string) => Promise<void>;
  onAddRecommendation: (gameId: string) => Promise<void>;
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
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
    },
  },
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
  onRegisterSession,
  onStartGame,
  onAddRecommendation,
  onCompleteGame,
  onOpenLogSession,
  onOpenCommandPalette,
}: HomePageProps) {
  const isNewView = shelf.length === 0;
  const [selectedActiveId, setSelectedActiveId] = useState<string | null>(null);
  const [drawerEntry, setDrawerEntry] = useState<ShelfEntryDto | null>(null);
  const [completeTarget, setCompleteTarget] = useState<ShelfEntryDto | null>(
    null
  );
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
  const completed = useMemo(
    () => shelf.filter((s) => s.status === "finalizados"),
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
    () => progression ?? computeProgressionFromShelf(shelf),
    [progression, shelf]
  );

  const { streakDays } = useMemo(
    () => buildDailyActivityMap(analytics, shelf),
    [analytics, shelf]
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
            onOpenCommandPalette={onOpenCommandPalette}
            onOpenRankModal={() => setRankModalOpen(true)}
          />
        </motion.div>

        {isNewView ? (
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
                  progression={effectiveProgression}
                  onOpenCampaignDrawer={setDrawerEntry}
                />
              </div>
            </motion.div>

            {/* 3. Interactive Shelf Deck (Quero Jogar / Pausados / Zerados) + Backlog Roulette */}
            <motion.div variants={sectionVariants}>
              <BacklogShelfDeck
                wantToPlay={wantToPlay}
                paused={paused}
                completed={completed}
                onStartGame={onStartGame}
                onOpenLogSession={onOpenLogSession}
                onOpenCampaignDrawer={setDrawerEntry}
                externalSpinTrigger={rouletteTrigger}
              />
            </motion.div>

            {/* 4. Discovery & Community Pulse */}
            <motion.div variants={sectionVariants}>
              <HomeDiscoveryCommunity
                recommendation={analytics.recommendation}
                friends={friends}
                onAddRecommendation={onAddRecommendation}
              />
            </motion.div>
          </>
        )}
      </motion.div>

      {/* Modals & Drawers */}
      <ProfileRankModal
        open={rankModalOpen}
        onOpenChange={setRankModalOpen}
        progression={effectiveProgression}
      />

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
