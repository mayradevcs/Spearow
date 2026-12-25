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
  friendsError?: boolean;
  progression?: PlayerProgressionSummary | null;
  isShelfLoading?: boolean;
  onUpdateProfile: (payload: UpdateProfilePayload) => Promise<void>;
  onUpdateShowcase?: (payload: {
    favoriteGameId: string | null;
    favoriteFranchiseSlug: string | null;
    favoriteFranchiseName: string | null;
    guiltyPleasureGameId: string | null;
  }) => Promise<void>;
  onToggleFriend: (friendId: string, currentlyFriend: boolean) => Promise<void>;
  onAcceptFriendRequest?: (
    requestId: string,
    targetUsername?: string
  ) => Promise<void>;
  onCancelOrDeclineFriendRequest?: (
    requestId: string,
    targetUsername?: string
  ) => Promise<void>;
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
}

export function ProfilePage({
  player,
  shelf,
  analytics,
  friends,
  friendsError,
  progression,
  isShelfLoading = false,
  onUpdateProfile,
  onUpdateShowcase,
  onToggleFriend,
  onAcceptFriendRequest,
  onCancelOrDeclineFriendRequest,
  onStartGame,
  onCompleteGame,
  onMoveStatus,
  onOpenLogSession,
  onOpenCommandPalette,
}: ProfilePageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [completingEntry, setCompletingEntry] = useState<ShelfEntryDto | null>(
    null
  );
  const [pausingEntry, setPausingEntry] = useState<ShelfEntryDto | null>(null);
  const [drawerGameId, setDrawerGameId] = useState<string | null>(null);
  const [rankModalOpen, setRankModalOpen] = useState(false);
  const rawTab = searchParams.get("aba");
  const activeTab: ProfileTabKey = rawTab === "sessoes" ? "sessoes" : "geral";

  const drawerEntry =
    shelf.find((item) => item.gameId === drawerGameId) ?? null;

  const handleOpenDrawer = (entry: ShelfEntryDto) => {
    setDrawerGameId(entry.gameId);
  };

  const handleSelectTab = (tab: ProfileTabKey) => {
    setSearchParams(tab === "geral" ? {} : { aba: tab });
  };

  const playingCount = shelf.filter((s) => s.status === "jogando-agora").length;
  const completedCount = shelf.filter((s) => s.status === "finalizados").length;
  const wantToPlayCount = shelf.filter((s) => s.status === "quero-jogar").length;
  const effectiveProgression = useMemo(
    () =>
      progression ??
      (isShelfLoading ? null : computeProgressionFromShelf(shelf)),
    [isShelfLoading, progression, shelf]
  );

  const effectiveFriendsCount =
    typeof player.friendsCount === "number"
      ? player.friendsCount
      : friends.filter((f) => f.isFriend).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="profile-hud-bg relative -mx-4 -my-8 min-h-[calc(100vh-5rem)] px-4 py-8 sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12"
    >
      <div className="relative z-10 space-y-6">
        <ProfileHeaderCard
        player={player}
        progression={effectiveProgression}
        shelf={shelf}
        analytics={analytics}
        friendsCount={effectiveFriendsCount}
        isShelfLoading={isShelfLoading}
        onUpdateProfile={onUpdateProfile}
        onOpenCampaignDrawer={handleOpenDrawer}
        onOpenRankModal={() => setRankModalOpen(true)}
      />

      <ProfileTabsNav
        activeTab={activeTab}
        sessionsCount={analytics.totalSessions}
        onSelectTab={handleSelectTab}
      />

      <motion.div
        key={activeTab}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
      >
        {activeTab === "geral" && (
          <ProfileOverviewBento
            shelf={shelf}
            analytics={analytics}
            friends={friends}
            friendsError={friendsError}
            playingCount={playingCount}
            wantToPlayCount={wantToPlayCount}
            completedCount={completedCount}
            isShelfLoading={isShelfLoading}
            topShowcaseSlot={
              <ProfileFavoritesRow
                favorites={player.favorites}
                shelf={shelf}
                onUpdateShowcase={onUpdateShowcase}
              />
            }
            asideTopSlot={
              <ProfileArchetypesCard
                archetypes={player.archetypes}
                shelf={shelf}
                onOpenCampaignDrawer={handleOpenDrawer}
              />
            }
            onToggleFriend={onToggleFriend}
            onAcceptFriendRequest={onAcceptFriendRequest}
            onCancelOrDeclineFriendRequest={onCancelOrDeclineFriendRequest}
            onStartGame={onStartGame}
            onOpenCommandPalette={onOpenCommandPalette}
            onOpenCampaignDrawer={handleOpenDrawer}
          />
        )}

        {activeTab === "sessoes" && (
          <ProfileSessionsTimeline
            sessions={analytics.recentSessions}
            totalSessions={analytics.totalSessions}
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
