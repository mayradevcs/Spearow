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
  onToggleFriend: (friendId: string, currentlyFriend: boolean) => Promise<void>;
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
  onToggleFriend,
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
    () => progression ?? computeProgressionFromShelf(shelf),
    [progression, shelf]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-y-8 gap-x-10">
      <div className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-2 gap-x-10 gap-y-8 items-start">
        <ProfileTelemetryCard
          shelf={shelf}
          analytics={analytics}
          playingCount={playingCount}
          wantToPlayCount={wantToPlayCount}
          completedCount={completedCount}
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
