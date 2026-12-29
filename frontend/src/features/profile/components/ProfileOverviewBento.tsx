import { useMemo, type ReactNode } from "react";
import type {
  AnalyticsDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { ProfileCompletedDiaryCard } from "./ProfileCompletedDiaryCard";
import { ProfilePlatformsCard } from "./ProfilePlatformsCard";
import { ProfileTelemetryCard } from "./ProfileTelemetryCard";
import { ProfileTrophiesCard } from "./ProfileTrophiesCard";
import { ProfileWantToPlayBox } from "./ProfileWantToPlayBox";

export interface ProfileOverviewBentoProps {
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  playingCount: number;
  wantToPlayCount: number;
  completedCount: number;
  isShelfLoading?: boolean;
  onAddCompleted?: () => void;
  onStartGame?: (entryId: string) => Promise<void>;
  topShowcaseSlot?: ReactNode;
  asideTopSlot?: ReactNode;
  favoritePlatform?: string | null;
  ownedPlatforms?: string[] | null;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
}

export function ProfileOverviewBento({
  shelf,
  analytics,
  playingCount,
  wantToPlayCount,
  completedCount,
  isShelfLoading = false,
  onAddCompleted,
  onStartGame,
  topShowcaseSlot,
  asideTopSlot,
  favoritePlatform,
  ownedPlatforms,
  onOpenCampaignDrawer,
}: ProfileOverviewBentoProps) {
  const wantToPlayList = useMemo(
    () => shelf.filter((s) => s.status === "quero-jogar"),
    [shelf]
  );
  const expandDiaryAside = completedCount >= 4;

  return (
    <div data-testid="bento-shelf-highlights">
      <div className="grid grid-cols-1 items-start gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_280px] xl:gap-x-12 xl:gap-y-7 min-[106rem]:grid-cols-[minmax(0,1fr)_340px]">
        <div className="@container/coluna min-w-0 space-y-10">
          <div className="grid grid-cols-1 items-start gap-10 @min-[44rem]:grid-cols-[minmax(0,440px)_minmax(0,1fr)] @min-[44rem]:gap-x-8 xl:@min-[44rem]:gap-x-10">
            <div className="min-w-0">
              {topShowcaseSlot}
            </div>
            <ProfileTrophiesCard
              shelf={shelf}
              isLoading={isShelfLoading}
              onOpenCampaignDrawer={onOpenCampaignDrawer}
            />
          </div>
          {asideTopSlot}
        </div>
        <aside className={`min-w-0 lg:relative lg:self-stretch ${expandDiaryAside ? "2xl:row-span-2" : ""}`}>
          <div className={`flex min-h-0 flex-col gap-6 ${expandDiaryAside ? "h-full lg:absolute lg:inset-0" : ""}`}>
            <div className={`flex min-h-0 flex-col ${expandDiaryAside ? "flex-1" : ""}`}>
              <ProfileCompletedDiaryCard onAddCompleted={onAddCompleted} shelf={shelf} isLoading={isShelfLoading} onOpenCampaignDrawer={onOpenCampaignDrawer} />
            </div>
            <div className="shrink-0">
              <ProfilePlatformsCard
                favoritePlatform={favoritePlatform}
                ownedPlatforms={ownedPlatforms}
                shelf={shelf}
              />
            </div>
          </div>
        </aside>
        <div className={`min-w-0 lg:col-span-2 ${expandDiaryAside ? "2xl:col-span-1" : ""}`}>
          <ProfileWantToPlayBox
            wantToPlayList={wantToPlayList}
            isLoading={isShelfLoading}
            onStartGame={onStartGame}
            onOpenCampaignDrawer={onOpenCampaignDrawer}
          />
        </div>
        <div className="min-w-0 lg:col-span-2">
          <ProfileTelemetryCard
            shelf={shelf}
            analytics={analytics}
            playingCount={playingCount}
            wantToPlayCount={wantToPlayCount}
            completedCount={completedCount}
            isShelfLoading={isShelfLoading}
          />
        </div>
      </div>
    </div>
  );
}
