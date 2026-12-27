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
import type { UpdateShowcasePayload } from "./api/profileApi";
import { ProfileActionModals } from "./components/ProfileActionModals";
import { ProfileArchetypesCard } from "./components/ProfileArchetypesCard";
import type { UpdateProfilePayload } from "./components/ProfileEditModal";
import { ProfileFriendsCard } from "./components/ProfileFriendsCard";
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
  const bannerUrl = player.favorites?.favoriteGame?.bannerUrl;
  // Sem arte, ou com link quebrado, o cabeçalho fica só com a identidade.
  const art = bannerUrl && bannerUrl !== brokenArt ? bannerUrl : null;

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
      {/* Mesmo topo do Início: arte alta que se dissolve no fundo da página. */}
      {art && (
        <img
          key={art}
          // A IGDB guarda o banner em tamanho médio; o topo do perfil pede o grande.
          src={art.replace("/t_screenshot_big/", "/t_1080p/")}
          alt=""
          // Some só quando nem a cópia do servidor carregou (ver `imageFallback`).
          onError={(e) => e.currentTarget.dataset.broken && setBrokenArt(art)}
          className="-mt-8 mx-[calc(50%-50vw)] h-[260px] w-screen max-w-none select-none object-cover object-top sm:h-[360px] xl:h-[460px] 2xl:h-[520px] [mask-image:linear-gradient(to_bottom,black_35%,rgb(0_0_0/0.7)_55%,rgb(0_0_0/0.35)_70%,rgb(0_0_0/0.1)_83%,transparent_95%)]"
        />
      )}
      <div className={`relative z-10 mx-auto max-w-4xl space-y-8 xl:mx-0 xl:[--lateral:max(12rem,calc(20.8vw-148px))] xl:ml-[calc(50%-50vw+var(--lateral))] xl:w-[calc(100vw-2*var(--lateral))] xl:max-w-none ${art ? "-mt-20" : ""}`}>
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
