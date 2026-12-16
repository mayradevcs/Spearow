import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { motion } from "motion/react";
import { History, LayoutGrid, Users } from "lucide-react";
import type {
  AnalyticsDto,
  FriendActivityDto,
  PlayerProfileDto,
  PlayerProgressionSummary,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../shared/api/types";
import { computeProgressionFromShelf } from "../../shared/constants/ranks";
import { CampaignDrawer } from "../sessions";
import { CompleteGameModal } from "../shelf/components/CompleteGameModal";
import { PauseGameModal } from "../shelf/components/PauseGameModal";
import { ProfileFriendsTab } from "./components/ProfileFriendsTab";
import { ProfileHeaderCard, type UpdateProfilePayload } from "./components/ProfileHeaderCard";
import { ProfileOverviewBento } from "./components/ProfileOverviewBento";
import { ProfileRankModal } from "./components/ProfileRankModal";
import { ProfileSessionsTimeline } from "./components/ProfileSessionsTimeline";

export interface ProfilePageProps {
  player: PlayerProfileDto;
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  friends: FriendActivityDto[];
  progression?: PlayerProgressionSummary | null;
  onUpdateProfile: (payload: UpdateProfilePayload) => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
  onToggleFriend: (friendId: string, currentlyFriend: boolean) => Promise<void>;
  onStartGame: (entryId: string) => Promise<void>;
  onRegisterSession: (
    entryId: string,
    payload: {
      percentageReached: number;
      minutesPlayed: number | null;
      note: string | null;
    }
  ) => Promise<void>;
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

const PROFILE_TABS = [
  { key: "geral", label: "Visão geral", icon: LayoutGrid },
  { key: "sessoes", label: "Sessões", icon: History },
  { key: "amigos", label: "Amigos", icon: Users },
] as const;

export function ProfilePage({
  player,
  shelf,
  analytics,
  friends,
  progression,
  onUpdateProfile,
  onDeleteAccount,
  onToggleFriend,
  onStartGame,
  onRegisterSession,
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
  const activeTab = searchParams.get("aba") ?? "geral";

  const drawerEntry =
    shelf.find((item) => item.gameId === drawerGameId) ?? null;

  const handleOpenDrawer = (entry: ShelfEntryDto) => {
    if (onOpenCampaignDrawer) {
      onOpenCampaignDrawer(entry);
      return;
    }
    setDrawerGameId(entry.gameId);
  };

  const activeGame =
    shelf.find((s) => s.status === "jogando-agora") ??
    shelf.find((s) => Boolean(s.coverUrl)) ??
    null;

  const playingCount = shelf.filter((s) => s.status === "jogando-agora").length;
  const completedCount = shelf.filter((s) => s.status === "finalizados").length;
  const totalMinutes =
    analytics.totalMinutes > 0
      ? analytics.totalMinutes
      : shelf.reduce((acc, item) => acc + item.totalMinutes, 0);
  const connectedFriendsCount = friends.filter((f) => f.isFriend).length;
  const effectiveProgression = useMemo(
    () => progression ?? computeProgressionFromShelf(shelf),
    [progression, shelf]
  );

  const tabCount = (key: (typeof PROFILE_TABS)[number]["key"]) => {
    if (key === "sessoes") return analytics.recentSessions.length;
    if (key === "amigos") return connectedFriendsCount;
    return null;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="space-y-6"
    >
      {/* Gamer Card HUD com Ambient Cover Glow + PNG de Controle + Editor Modal */}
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
        onNavigateTab={(tab) => {
          if (tab === "geral") {
            setSearchParams({});
          } else {
            setSearchParams({ aba: tab });
          }
        }}
      />

      {/* Navegação de Abas HUD com layoutId */}
      <nav
        aria-label="Abas do perfil"
        className="inline-flex flex-wrap gap-1 rounded-sm border border-white/[0.08] bg-[#0D1017] p-1"
      >
        {PROFILE_TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          const Icon = tab.icon;
          const count = tabCount(tab.key);
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() =>
                setSearchParams(tab.key === "geral" ? {} : { aba: tab.key })
              }
              className={`relative inline-flex items-center gap-2 rounded-sm px-3.5 py-2 text-xs font-semibold transition-colors ${
                isActive ? "text-white" : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="profile-active-tab"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-sm border border-[#38BDF8]/40 bg-[#38BDF8]/15"
                />
              )}
              <Icon
                className={`relative z-10 h-3.5 w-3.5 ${
                  isActive ? "text-[#38BDF8]" : "text-zinc-500"
                }`}
              />
              <span className="relative z-10">{tab.label}</span>
              {count !== null && count > 0 && (
                <span className="font-hud-mono relative z-10 rounded-sm bg-white/[0.08] px-1.5 py-0.5 text-[10px] tabular-nums text-zinc-200">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Conteúdo animado da aba ativa */}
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
            progression={effectiveProgression}
            onOpenRankModal={() => setRankModalOpen(true)}
            onStartGame={onStartGame}
            onOpenLogSession={onOpenLogSession}
            onRegisterSession={onRegisterSession}
            onGoToSessions={() => setSearchParams({ aba: "sessoes" })}
            onRequestComplete={(entry) => setCompletingEntry(entry)}
            onOpenCommandPalette={onOpenCommandPalette}
            onOpenCampaignDrawer={handleOpenDrawer}
          />
        )}

        {activeTab === "sessoes" && (
          <ProfileSessionsTimeline
            sessions={analytics.recentSessions}
            shelf={shelf}
            todayDate={analytics.todayDate}
            onOpenCampaignDrawer={handleOpenDrawer}
          />
        )}

        {activeTab === "amigos" && (
          <ProfileFriendsTab friends={friends} onToggleFriend={onToggleFriend} />
        )}
      </motion.div>

      <CompleteGameModal
        entry={completingEntry}
        open={completingEntry !== null}
        onOpenChange={(open) => {
          if (!open) setCompletingEntry(null);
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

      <PauseGameModal
        entry={pausingEntry}
        open={pausingEntry !== null}
        onOpenChange={(open) => {
          if (!open) setPausingEntry(null);
        }}
        onConfirm={async (entry, payload) => {
          await onMoveStatus(entry.id, "pausados", {
            checkpointNote: payload.checkpointNote,
          });
        }}
      />

      <CampaignDrawer
        entry={drawerEntry}
        open={drawerEntry !== null}
        onOpenChange={(open) => {
          if (!open) setDrawerGameId(null);
        }}
        onOpenLogSession={onOpenLogSession}
        onChangeStatus={async (targetEntry, nextStatus) => {
          if (nextStatus === "finalizados") {
            setCompletingEntry(targetEntry);
            return;
          }
          if (nextStatus === "pausados") {
            setPausingEntry(targetEntry);
            return;
          }
          await onMoveStatus(targetEntry.id, nextStatus);
        }}
      />

      <ProfileRankModal
        open={rankModalOpen}
        onOpenChange={setRankModalOpen}
        progression={effectiveProgression}
      />
    </motion.div>
  );
}
