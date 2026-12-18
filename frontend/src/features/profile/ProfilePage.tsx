import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { motion } from "motion/react";
import type {
  AnalyticsDto,
  FriendActivityDto,
  PlayerProfileDto,
  PlayerProgressionSummary,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../shared/api/types";
import { resolveTotalMinutes } from "../../shared/lib/activityStats";
import { computeProgressionFromShelf } from "../../shared/lib/rankProgression";
import { ProfileActionModals } from "./components/ProfileActionModals";
import { ProfileArchetypesCard } from "./components/ProfileArchetypesCard";
import type { UpdateProfilePayload } from "./components/ProfileEditModal";
import { ProfileFavoritesRow } from "./components/ProfileFavoritesRow";
import { ProfileHeaderCard } from "./components/ProfileHeaderCard";
import { ProfileOverviewBento } from "./components/ProfileOverviewBento";
import { ProfileSessionsTimeline } from "./components/ProfileSessionsTimeline";
import { ProfileTabsNav, type ProfileTabKey } from "./components/ProfileTabsNav";

export interface ProfilePageProps {
  player: PlayerProfileDto;
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  friends: FriendActivityDto[];
  progression?: PlayerProgressionSummary | null;
  isOwner?: boolean;
  onUpdateProfile: (payload: UpdateProfilePayload) => Promise<void>;
  onUpdateShowcase?: (payload: {
    favoriteGameId: string | null;
    favoriteFranchiseSlug: string | null;
    favoriteFranchiseName: string | null;
    guiltyPleasureGameId: string | null;
  }) => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
  onToggleFriend: (friendId: string, currentlyFriend: boolean) => Promise<void>;
  onStartGame: (entryId: string) => Promise<void>;
  onCompleteGame: (
    entryId: string,
    payload: {
      completedMainStory: boolean;
      completed100Percent: boolean;
      completionYear: number | null;
      platform?: string;
    }
  ) => Promise<void>;
  onMoveStatus: (
    entryId: string,
    status: Exclude<ShelfStatusSlug, "finalizados">,
    options?: { checkpointNote?: string | null }
  ) => Promise<void>;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  onOpenCommandPalette?: () => void;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
}

export function ProfilePage({
  player,
  shelf,
  analytics,
  friends,
  progression,
  isOwner = true,
  onUpdateProfile,
  onUpdateShowcase,
  onDeleteAccount,
  onToggleFriend,
  onStartGame,
  onCompleteGame,
  onMoveStatus,
  onOpenLogSession,
  onOpenCommandPalette,
  onOpenCampaignDrawer,
}: ProfilePageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [completingEntry, setCompletingEntry] = useState<ShelfEntryDto | null>(
    null
  );
  const [pausingEntry, setPausingEntry] = useState<ShelfEntryDto | null>(null);
  const [drawerGameId, setDrawerGameId] = useState<string | null>(null);
  const [rankModalOpen, setRankModalOpen] = useState(false);
  const activeTab = searchParams.get("aba") === "sessoes" ? "sessoes" : "geral";

  const drawerEntry =
    shelf.find((item) => item.gameId === drawerGameId) ?? null;

  const handleOpenDrawer = (entry: ShelfEntryDto) => {
    if (onOpenCampaignDrawer) {
      onOpenCampaignDrawer(entry);
      return;
    }
    setDrawerGameId(entry.gameId);
  };

  const handleSelectTab = (tab: ProfileTabKey) => {
    setSearchParams(tab === "geral" ? {} : { aba: tab });
  };

  const activeGame =
    shelf.find((s) => s.status === "jogando-agora") ??
    shelf.find((s) => Boolean(s.coverUrl)) ??
    null;

  const playingCount = shelf.filter((s) => s.status === "jogando-agora").length;
  const completedCount = shelf.filter((s) => s.status === "finalizados").length;
  const wantToPlayCount = shelf.filter((s) => s.status === "quero-jogar").length;
  const totalMinutes = resolveTotalMinutes(analytics, shelf);
  const effectiveProgression = useMemo(
    () => progression ?? computeProgressionFromShelf(shelf),
    [progression, shelf]
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="profile-hud-bg relative -mx-4 -my-8 min-h-[calc(100vh-5rem)] px-4 py-8 sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12"
    >
      <div
        aria-hidden="true"
        className="profile-top-grid pointer-events-none absolute inset-x-0 top-0 h-[440px]"
      />

      <div className="relative z-10 space-y-6">
        <ProfileHeaderCard
        player={player}
        activeGame={activeGame}
        dominantGenre={analytics.dominantGenre}
        progression={effectiveProgression}
        stats={{
          playingCount,
          completedCount,
          totalMinutes,
          totalSessions: analytics.totalSessions,
        }}
        onUpdateProfile={onUpdateProfile}
        onDeleteAccount={onDeleteAccount}
        onNavigateTab={(tab) => handleSelectTab(tab)}
      />

      <ProfileTabsNav
        activeTab={activeTab}
        sessionsCount={analytics.recentSessions.length}
        onSelectTab={handleSelectTab}
      />

      <motion.div
        key={activeTab}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
      >
        {activeTab === "geral" && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-2 lg:items-start">
              <ProfileFavoritesRow
                favorites={player.favorites}
                favoritePlatform={player.favoritePlatform}
                shelf={shelf}
                isOwner={isOwner}
                onUpdateShowcase={onUpdateShowcase}
                onSelectFavoritePlatform={async (platform) => {
                  await onUpdateProfile({
                    displayName: player.displayName,
                    bio: player.bio ?? "",
                    favoritePlatform: platform,
                    avatarColor: player.avatarColor,
                    avatarUrl: player.avatarUrl ?? null,
                    isPublicProfile: player.isPublicProfile,
                    gamerTitle: player.gamerTitle ?? null,
                    ownedPlatforms: player.ownedPlatforms ?? undefined,
                  });
                }}
              />

              <ProfileArchetypesCard
                archetypes={player.archetypes}
                shelf={shelf}
                onOpenCampaignDrawer={handleOpenDrawer}
              />
            </div>

            <ProfileOverviewBento
              shelf={shelf}
              analytics={analytics}
              friends={friends}
              playingCount={playingCount}
              wantToPlayCount={wantToPlayCount}
              completedCount={completedCount}
              progression={effectiveProgression}
              onToggleFriend={onToggleFriend}
              onOpenRankModal={() => setRankModalOpen(true)}
              onStartGame={onStartGame}
              onGoToSessions={() => setSearchParams({ aba: "sessoes" })}
              onOpenCommandPalette={onOpenCommandPalette}
              onOpenCampaignDrawer={handleOpenDrawer}
            />
          </div>
        )}

        {activeTab === "sessoes" && (
          <ProfileSessionsTimeline
            sessions={analytics.recentSessions}
            shelf={shelf}
            todayDate={analytics.todayDate}
            onOpenCampaignDrawer={handleOpenDrawer}
          />
        )}
      </motion.div>

      <ProfileActionModals
        completingEntry={completingEntry}
        pausingEntry={pausingEntry}
        drawerEntry={drawerEntry}
        rankModalOpen={rankModalOpen}
        progression={effectiveProgression}
        onCloseComplete={() => setCompletingEntry(null)}
        onClosePause={() => setPausingEntry(null)}
        onCloseDrawer={() => setDrawerGameId(null)}
        onRankModalOpenChange={setRankModalOpen}
        onRequestComplete={setCompletingEntry}
        onRequestPause={setPausingEntry}
        onOpenLogSession={onOpenLogSession}
        onCompleteGame={onCompleteGame}
        onMoveStatus={onMoveStatus}
      />
      </div>
    </motion.div>
  );
}
