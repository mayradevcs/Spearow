import { useEffect, useMemo, useState } from "react";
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
import type { UpdateShowcasePayload } from "./api/profileApi";
import { ProfileActionModals } from "./components/ProfileActionModals";
import { ProfileArchetypesCard } from "./components/ProfileArchetypesCard";
import type { UpdateProfilePayload } from "./components/ProfileEditModal";
import { ProfileFriendsCard } from "./components/ProfileFriendsCard";
import { ProfileFavoritesRow } from "./components/ProfileFavoritesRow";
import { ProfileHeaderArt, useHeaderArt } from "./components/ProfileHeaderArt";
import { ProfileHeaderCard } from "./components/ProfileHeaderCard";
import { ProfileOverviewBento } from "./components/ProfileOverviewBento";
import { ProfileSessionsTimeline } from "./components/ProfileSessionsTimeline";
import { ProfileTabsNav, type ProfileTabKey } from "./components/ProfileTabsNav";
import { resetEdicao } from "./lib/profileEditStore";

export interface ProfilePageProps {
  player: PlayerProfileDto;
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  friends: FriendActivityDto[];
  friendsError?: boolean;
  progression?: PlayerProgressionSummary | null;
  isShelfLoading?: boolean;
  onUpdateProfile: (payload: UpdateProfilePayload) => Promise<void>;
  onUpdateShowcase?: (payload: UpdateShowcasePayload) => Promise<void>;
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
  useEffect(() => resetEdicao, []);
  const rawTab = searchParams.get("aba");
  const activeTab: ProfileTabKey =
    rawTab === "sessoes" || rawTab === "amigos" ? rawTab : "geral";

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

  const [brokenArt, setBrokenArt] = useState<string>();
  const favoriteGame = player.favorites?.favoriteGame;
  const header = useHeaderArt(favoriteGame?.id ?? null, favoriteGame?.bannerUrl, brokenArt);
  const art = header.art;

  const effectiveFriendsCount =
    typeof player.friendsCount === "number"
      ? player.friendsCount
      : friends.filter((f) => f.isFriend).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="profile-hud-bg [&_:is(a,button,input):focus-visible]:outline-2 [&_:is(a,button,input):focus-visible]:outline-solid [&_:is(a,button,input):focus-visible]:outline-[#A78BFA] relative -mx-4 -my-8 min-h-[calc(100vh-5rem)] px-4 py-8 sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12"
    >
      {art && favoriteGame && (
        <ProfileHeaderArt gameId={favoriteGame.id} title={favoriteGame.title} art={art} position={header.position} onBroken={() => setBrokenArt(art)} />
      )}
      <div className={`relative z-10 mx-auto max-w-4xl space-y-8 lg:max-w-5xl xl:mx-0 xl:[--lateral:max(6rem,calc(20.8vw-148px))] xl:ml-[calc(50%-50vw+var(--lateral))] xl:w-[calc(100vw-2*var(--lateral))] xl:max-w-none ${art ? "-mt-20" : ""}`}>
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
        showFriendsTab
        friendsCount={effectiveFriendsCount}
        pendingRequestsCount={
          friends.filter((f) => f.friendshipStatus === "IncomingPending").length
        }
        onSelectTab={handleSelectTab}
      />

      <div className="min-h-screen">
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
              playingCount={playingCount}
              wantToPlayCount={wantToPlayCount}
              completedCount={completedCount}
              isShelfLoading={isShelfLoading}
              onAddCompleted={onOpenCommandPalette}
              onStartGame={onStartGame}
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
              hasFullArchetype={(player.archetypes?.primary?.exampleGames?.length ?? 0) >= 2}
              favoritePlatform={player.favoritePlatform}
              ownedPlatforms={player.ownedPlatforms}
              onOpenCampaignDrawer={handleOpenDrawer}
            />
          )}

          {activeTab === "amigos" && (
            <ProfileFriendsCard
              friends={friends}
              hasError={friendsError}
              onToggleFriend={onToggleFriend}
              onAcceptFriendRequest={onAcceptFriendRequest}
              onCancelOrDeclineFriendRequest={onCancelOrDeclineFriendRequest}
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
      </div>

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
