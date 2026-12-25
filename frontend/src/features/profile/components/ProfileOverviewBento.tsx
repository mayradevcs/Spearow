import { useMemo, type ReactNode } from "react";
import type {
  AnalyticsDto,
  FriendActivityDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { ProfileCompletedDiaryCard } from "./ProfileCompletedDiaryCard";
import { ProfileFriendsCard } from "./ProfileFriendsCard";
import { ProfileWantToPlayBox } from "./ProfileWantToPlayBox";
import { ProfileTelemetryCard } from "./ProfileTelemetryCard";

export interface ProfileOverviewBentoProps {
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  friends: FriendActivityDto[];
  friendsError?: boolean;
  playingCount: number;
  wantToPlayCount: number;
  completedCount: number;
  isShelfLoading?: boolean;
  topShowcaseSlot?: ReactNode;
  asideTopSlot?: ReactNode;
  onToggleFriend: (friendId: string, currentlyFriend: boolean) => Promise<void>;
  onAcceptFriendRequest?: (
    requestId: string,
    targetUsername?: string
  ) => Promise<void>;
  onCancelOrDeclineFriendRequest?: (
    requestId: string,
    targetUsername?: string
  ) => Promise<void>;
  onStartGame?: (entryId: string) => Promise<void>;
  onOpenCommandPalette?: () => void;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
}

export function ProfileOverviewBento({
  shelf,
  analytics,
  friends,
  friendsError,
  playingCount,
  wantToPlayCount,
  completedCount,
  isShelfLoading = false,
  topShowcaseSlot,
  asideTopSlot,
  onToggleFriend,
  onAcceptFriendRequest,
  onCancelOrDeclineFriendRequest,
  onStartGame,
  onOpenCommandPalette,
  onOpenCampaignDrawer,
}: ProfileOverviewBentoProps) {
  const wantToPlayList = useMemo(
    () => shelf.filter((s) => s.status === "quero-jogar"),
    [shelf]
  );

  return (
    <div data-testid="bento-shelf-highlights" className="space-y-8">
      {/* Colunas independentes: a altura de uma não abre vão na outra. */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,600px)_minmax(320px,1fr)]">
        <div className="flex min-w-0 flex-col gap-8">
          {topShowcaseSlot}

          <ProfileWantToPlayBox
            wantToPlayList={wantToPlayList}
            isLoading={isShelfLoading}
            onStartGame={onStartGame}
            onOpenCampaignDrawer={onOpenCampaignDrawer}
          />

          <ProfileCompletedDiaryCard
            shelf={shelf}
            onOpenCommandPalette={onOpenCommandPalette}
            onOpenCampaignDrawer={onOpenCampaignDrawer}
          />
        </div>

        <aside className="flex min-w-0 flex-col gap-8">
          {asideTopSlot}

          <ProfileFriendsCard
            friends={friends}
            hasError={friendsError}
            onToggleFriend={onToggleFriend}
            onAcceptFriendRequest={onAcceptFriendRequest}
            onCancelOrDeclineFriendRequest={onCancelOrDeclineFriendRequest}
          />
        </aside>
      </div>

      <ProfileTelemetryCard
        shelf={shelf}
        analytics={analytics}
        playingCount={playingCount}
        wantToPlayCount={wantToPlayCount}
        completedCount={completedCount}
        isShelfLoading={isShelfLoading}
      />
    </div>
  );
}
