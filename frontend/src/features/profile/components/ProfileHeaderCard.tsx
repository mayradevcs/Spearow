import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CheckCircle2, SquarePen } from "lucide-react";
import type {
  AnalyticsDto,
  PlayerProfileDto,
  PlayerProgressionSummary,
  PublicPlayingNowDto,
  PublicProfileDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { getAvatarInitials } from "../../../shared/lib/formatters";
import {
  ProfileEditModal,
  type UpdateProfilePayload,
} from "./ProfileEditModal";
import { ProfileFavoritePlatformTag } from "./ProfileFavoritePlatformTag";
import {
  ProfileHeaderFooterMeta,
  ProfileHeaderPlayingNowCard,
  ProfileHeaderRankPanel,
  resolveRecentPlayingNow,
} from "./ProfileHeaderHudMeta";

type ProfileHeaderPlayer = PlayerProfileDto | PublicProfileDto;

export interface ProfileHeaderCardProps {
  player: ProfileHeaderPlayer;
  progression?: PlayerProgressionSummary | null;
  shelf?: ShelfEntryDto[];
  analytics?: AnalyticsDto | null;
  playingNow?: PublicPlayingNowDto | null;
  friendsCount?: number;
  isShelfLoading?: boolean;
  isOwner?: boolean;
  showRank?: boolean;
  favoritePlatformCompletedCount?: number;
  headerActionSlot?: ReactNode;
  onUpdateProfile?: (payload: UpdateProfilePayload) => Promise<void>;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
  onOpenRankModal?: () => void;
}

export function ProfileHeaderCard({
  player,
  progression,
  shelf = [],
  analytics,
  playingNow = null,
  friendsCount,
  isShelfLoading = false,
  isOwner = true,
  showRank = true,
  favoritePlatformCompletedCount,
  headerActionSlot,
  onUpdateProfile,
  onOpenCampaignDrawer,
  onOpenRankModal,
}: ProfileHeaderCardProps) {
  const [editing, setEditing] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!successMessage) return;
    const timer = window.setTimeout(() => setSuccessMessage(null), 4500);
    return () => window.clearTimeout(timer);
  }, [successMessage]);

  const avatarSrc = (player.avatarUrl ?? "").trim();

  const primaryPlatform = player.favoritePlatform?.trim() || null;

  const secondaryPlatforms = useMemo(() => {
    const seen = new Set<string>();
    if (primaryPlatform) {
      seen.add(primaryPlatform.toLowerCase());
    }
    const list: string[] = [];
    for (const plat of player.ownedPlatforms ?? []) {
      const trimmed = plat?.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(trimmed);
    }
    return list;
  }, [primaryPlatform, player.ownedPlatforms]);

  // Perfil de outro jogador usa o "jogando agora" do servidor: a estante pública é resumida.
  const recentPlayingNow = useMemo(
    () =>
      isShelfLoading || !isOwner
        ? null
        : resolveRecentPlayingNow(shelf, analytics),
    [analytics, isOwner, isShelfLoading, shelf]
  );

  return (
    <>
      <section className="relative">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 flex-1 items-start gap-5 sm:items-center sm:gap-6">
            <div className="relative shrink-0">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={player.displayName}
                  data-testid="profile-avatar-image"
                  className="h-28 w-28 rounded-full border border-white/10 bg-[#0B0F17] object-cover sm:h-36 sm:w-36 lg:h-40 lg:w-40"
                />
              ) : (
                <div
                  className="flex h-28 w-28 items-center justify-center rounded-full border border-white/10 bg-[#0E1420] text-4xl font-bold text-[#7DD3FC] sm:h-36 sm:w-36 sm:text-5xl lg:h-40 lg:w-40"
                >
                  {getAvatarInitials(player.displayName)}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h1 className="min-w-0 break-words text-2xl font-bold tracking-tight text-white">
                  {player.displayName}
                </h1>
                <span className="text-xs text-slate-400">
                  @{player.username}
                </span>
                {isOwner && onUpdateProfile ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSuccessMessage(null);
                      setEditing(true);
                    }}
                    className="inline-flex shrink-0 items-center gap-1.5 self-center rounded-sm bg-white/[0.07] px-3.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.12] hover:text-white active:scale-[0.98]"
                  >
                    <SquarePen className="h-3.5 w-3.5 shrink-0" />
                    <span>Editar perfil</span>
                  </button>
                ) : (
                  headerActionSlot ?? null
                )}
              </div>

              {player.bio && (
                <p className="min-w-0 break-words mt-1.5 max-w-xl text-sm text-slate-300">
                  {player.bio}
                </p>
              )}

              {(primaryPlatform || secondaryPlatforms.length > 0) && (
                <div
                  className="mt-2.5 flex flex-wrap items-center gap-1.5"
                  aria-label="Plataformas do setup"
                >
                  <ProfileFavoritePlatformTag
                    favoritePlatform={player.favoritePlatform}
                    shelf={shelf}
                    isOwner={isOwner}
                    serverCompletedCount={favoritePlatformCompletedCount}
                  />
                  {secondaryPlatforms.map((plat) => (
                    <span
                      key={plat}
                      className="rounded-sm bg-white/[0.05] px-2.5 py-1 text-xs text-slate-300"
                    >
                      {plat}
                    </span>
                  ))}
                </div>
              )}

              <ProfileHeaderFooterMeta
                createdAtUtc={player.createdAtUtc}
                totalGamesCount={player.totalGamesCount}
                friendsCount={friendsCount}
                lastSessionAtUtc={player.lastSessionAtUtc}
                shelf={shelf}
                analytics={analytics}
                isShelfLoading={isShelfLoading}
              />
            </div>
          </div>

          <div className="flex w-full max-w-[320px] shrink-0 flex-col gap-3 lg:w-[320px]">
            {showRank && (
              <ProfileHeaderRankPanel
                progression={progression}
                onOpenRankModal={onOpenRankModal}
              />
            )}

            {recentPlayingNow ? (
              <ProfileHeaderPlayingNowCard
                entry={recentPlayingNow}
                onOpenCampaignDrawer={onOpenCampaignDrawer}
              />
            ) : playingNow ? (
              <ProfileHeaderPlayingNowCard publicPlayingNow={playingNow} />
            ) : null}
          </div>
        </div>

        {successMessage && !editing && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-sm border border-[#10B981]/40 bg-[#10B981]/10 px-3.5 py-2.5 text-xs font-medium text-[#10B981]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}
      </section>

      {isOwner && onUpdateProfile && "email" in player && (
        <ProfileEditModal
          open={editing}
          onOpenChange={setEditing}
          player={player}
          onSave={onUpdateProfile}
          onSaved={() => setSuccessMessage("Perfil atualizado com sucesso!")}
        />
      )}
    </>
  );
}
