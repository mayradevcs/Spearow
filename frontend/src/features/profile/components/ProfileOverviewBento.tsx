import { useMemo } from "react";
import type {
  AnalyticsDto,
  FriendActivityDto,
  PlayerProgressionSummary,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { computeProgressionFromShelf } from "../../../shared/lib/rankProgression";
import { ProfileCompletedDiaryCard } from "./ProfileCompletedDiaryCard";
import { ProfileLevelOverviewCard } from "./ProfileLevelOverviewCard";
import { ProfileRecentSessionsCard } from "./ProfileRecentSessionsCard";
import { ProfileShelfHighlights } from "./ProfileShelfHighlights";
import { ProfileTelemetryCard } from "./ProfileTelemetryCard";

export interface ProfileOverviewBentoProps {
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  friends: FriendActivityDto[];
  playingCount: number;
  wantToPlayCount: number;
  completedCount: number;
  progression?: PlayerProgressionSummary | null;
  isShelfLoading?: boolean;
  onToggleFriend: (friendId: string, currentlyFriend: boolean) => Promise<void>;
  onAcceptFriendRequest?: (
    requestId: string,
    targetUsername?: string
  ) => Promise<void>;
  onCancelOrDeclineFriendRequest?: (
    requestId: string,
    targetUsername?: string
  ) => Promise<void>;
  onOpenRankModal?: () => void;
  onStartGame?: (entryId: string) => Promise<void>;
  onGoToSessions?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
}

export function ProfileOverviewBento({
  shelf,
  analytics,
  friends,
  playingCount,
  wantToPlayCount,
  completedCount,
  progression,
  isShelfLoading = false,
  onToggleFriend,
  onAcceptFriendRequest,
  onCancelOrDeclineFriendRequest,
  onOpenRankModal,
  onStartGame,
  onGoToSessions,
  onOpenCommandPalette,
  onOpenCampaignDrawer,
}: ProfileOverviewBentoProps) {
  const wantToPlayList = useMemo(
    () => shelf.filter((s) => s.status === "quero-jogar"),
    [shelf]
  );

  const effectiveProgression = useMemo(
    () =>
      progression ??
      (isShelfLoading ? null : computeProgressionFromShelf(shelf)),
    [isShelfLoading, progression, shelf]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-y-8 gap-x-10">
      <div className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-2 gap-x-10 gap-y-8 items-stretch">
        <ProfileTelemetryCard
          shelf={shelf}
          analytics={analytics}
          playingCount={playingCount}
          wantToPlayCount={wantToPlayCount}
          completedCount={completedCount}
          isShelfLoading={isShelfLoading}
        />

        <ProfileCompletedDiaryCard
          shelf={shelf}
          onOpenCommandPalette={onOpenCommandPalette}
          onOpenCampaignDrawer={onOpenCampaignDrawer}
        />
      </div>

      <ProfileShelfHighlights
        wantToPlayList={wantToPlayList}
        friends={friends}
        onToggleFriend={onToggleFriend}
        onAcceptFriendRequest={onAcceptFriendRequest}
        onCancelOrDeclineFriendRequest={onCancelOrDeclineFriendRequest}
        onStartGame={onStartGame}
        onOpenCampaignDrawer={onOpenCampaignDrawer}
      />

      <ProfileLevelOverviewCard
        progression={effectiveProgression}
        onOpenRankModal={onOpenRankModal}
      />

      <ProfileRecentSessionsCard
        shelf={shelf}
        analytics={analytics}
        onGoToSessions={onGoToSessions}
        onOpenCampaignDrawer={onOpenCampaignDrawer}
      />
    </div>
  );
}
