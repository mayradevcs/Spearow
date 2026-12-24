import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CheckCircle2, Gamepad2, SquarePen } from "lucide-react";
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
import {
  ProfileHeaderFooterMeta,
  ProfileHeaderPlayingNowCard,
  ProfileHeaderPrimaryArchetype,
  ProfileHeaderRankPanel,
  resolveRecentPlayingNow,
} from "./ProfileHeaderHudMeta";

export type ProfileHeaderPlayer = PlayerProfileDto | PublicProfileDto;

export interface ProfileHeaderCardProps {
  player: ProfileHeaderPlayer;
  dominantGenre: string | null;
  progression?: PlayerProgressionSummary | null;
  shelf?: ShelfEntryDto[];
  analytics?: AnalyticsDto | null;
  playingNow?: PublicPlayingNowDto | null;
  friendsCount?: number;
  isShelfLoading?: boolean;
  isOwner?: boolean;
  headerActionSlot?: ReactNode;
  onUpdateProfile?: (payload: UpdateProfilePayload) => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
}

export function ProfileHeaderCard({
  player,
  dominantGenre,
  progression,
  shelf = [],
  analytics,
  playingNow = null,
  friendsCount,
  isShelfLoading = false,
  isOwner = true,
  headerActionSlot,
  onUpdateProfile,
  onDeleteAccount,
  onOpenCampaignDrawer,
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
      <section className="relative pt-1 pb-2">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="flex min-w-0 flex-1 items-start gap-5">
            <div className="relative shrink-0">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={player.displayName}
                  data-testid="profile-avatar-image"
                  className="h-24 w-24 sm:h-28 sm:w-28 rounded-2xl border border-white/10 bg-[#0B0F17] object-cover"
                />
              ) : (
                <div
                  className="flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-2xl border border-white/10 bg-[#172033] text-3xl sm:text-4xl font-bold text-[#7DD3FC]"
                >
                  {getAvatarInitials(player.displayName)}
                </div>
              )}

              <span
                aria-hidden="true"
                className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full bg-[#10B981] ring-2 ring-[#0B0F17]"
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h1 className="text-2xl font-bold uppercase tracking-wide text-white">
                  {player.displayName}
                </h1>
                <span className="font-hud-mono text-xs text-slate-400">
                  @{player.username}
                </span>
              </div>

              <div className="mt-1">
                <ProfileHeaderPrimaryArchetype archetypes={player.archetypes} />
              </div>

              {player.bio && (
                <p className="mt-1.5 max-w-xl text-sm text-slate-300">
                  {player.bio}
                </p>
              )}

              {(primaryPlatform || secondaryPlatforms.length > 0) && (
                <div
                  className="mt-2.5 flex flex-wrap items-center gap-1.5"
                  aria-label="Plataformas do setup"
                >
                  {primaryPlatform && (
                    <span
                      data-testid="profile-primary-platform-badge"
                      title="Plataforma principal"
                      className="font-hud-mono inline-flex items-center gap-1 rounded border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#7DD3FC]"
                    >
                      <Gamepad2 className="h-3 w-3 shrink-0" />
                      <span>{primaryPlatform}</span>
                    </span>
                  )}
                  {secondaryPlatforms.map((plat) => (
                    <span
                      key={plat}
                      className="font-hud-mono rounded border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] uppercase text-slate-300"
                    >
                      {plat}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-start gap-3 md:items-end">
            <ProfileHeaderRankPanel progression={progression} />

            {isOwner && onUpdateProfile ? (
              <button
                type="button"
                onClick={() => {
                  setSuccessMessage(null);
                  setEditing(true);
                }}
                className="font-hud-mono inline-flex shrink-0 items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.04] px-3.5 py-2 text-[11px] font-medium uppercase tracking-wider text-slate-200 transition-colors hover:border-white/25 hover:bg-white/10 hover:text-white active:scale-[0.98]"
              >
                <SquarePen className="h-3.5 w-3.5 shrink-0" />
                <span>Editar perfil</span>
              </button>
            ) : (
              headerActionSlot ?? null
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          {recentPlayingNow ? (
            <ProfileHeaderPlayingNowCard
              entry={recentPlayingNow}
              onOpenCampaignDrawer={onOpenCampaignDrawer}
            />
          ) : playingNow ? (
            <ProfileHeaderPlayingNowCard publicPlayingNow={playingNow} />
          ) : (
            <div aria-hidden="true" />
          )}

          <div className="md:ml-auto md:text-right">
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

        {successMessage && !editing && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 px-3.5 py-2.5 text-xs font-medium text-[#10B981]"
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
          dominantGenre={dominantGenre}
          onSave={onUpdateProfile}
          onDeleteAccount={onDeleteAccount}
          onSaved={() => setSuccessMessage("Perfil atualizado com sucesso!")}
        />
      )}
    </>
  );
}
