import { useMemo, type ReactNode } from "react";
import type {
  AnalyticsDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { ProfileCompletedDiaryCard } from "./ProfileCompletedDiaryCard";
import { ProfileTelemetryCard } from "./ProfileTelemetryCard";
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
  onOpenCampaignDrawer,
}: ProfileOverviewBentoProps) {
  const wantToPlayList = useMemo(
    () => shelf.filter((s) => s.status === "quero-jogar"),
    [shelf]
  );

  return (
    <div data-testid="bento-shelf-highlights">
      {/* O diário fica em pé ao lado; em monitor grande, o calendário da Telemetria fica alinhado embaixo dele. */}
      <div className="grid grid-cols-1 items-start gap-x-8 gap-y-12 lg:grid-cols-[minmax(0,1fr)_280px] min-[106rem]:grid-cols-[minmax(0,1fr)_340px]">
        {/* Havendo largura, Arquétipos vai ao lado dos Favoritos e os secundários ocupam a linha de baixo. */}
        <div className="@container/coluna min-w-0">
          <div className="grid grid-cols-1 gap-12 @min-[50rem]:grid-cols-[minmax(0,min(62%,740px))_minmax(0,1fr)] @min-[50rem]:grid-rows-[auto_1fr_auto] @min-[50rem]:gap-x-8 @min-[50rem]:gap-y-4">
            <div className="min-w-0 @min-[50rem]:col-start-1 @min-[50rem]:row-span-2 @min-[50rem]:row-start-1">
              {topShowcaseSlot}
            </div>
            {asideTopSlot}
          </div>
        </div>
        {/* Sem altura própria: o diário acompanha a coluna ao lado e mostra as linhas que cabem. */}
        <aside className="min-w-0 lg:relative lg:self-stretch 2xl:row-span-2">
          <ProfileCompletedDiaryCard onAddCompleted={onAddCompleted} shelf={shelf} isLoading={isShelfLoading} onOpenCampaignDrawer={onOpenCampaignDrawer} />
        </aside>
        <div className="min-w-0 lg:col-span-2 2xl:col-span-1">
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
