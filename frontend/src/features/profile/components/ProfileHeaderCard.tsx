import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Gamepad2 } from "lucide-react";
import type {
  PlayerProfileDto,
  PlayerProgressionSummary,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { getAvatarInitials } from "../../../shared/lib/formatters";
import { resolveProfileTheme } from "../lib/profileThemes";
import {
  ProfileEditModal,
  type UpdateProfilePayload,
} from "./ProfileEditModal";
import {
  ProfileHeaderPrimaryArchetype,
  ProfileHeaderRankPanel,
  type ProfileHeaderStats,
} from "./ProfileHeaderHudMeta";

export interface ProfileHeaderCardProps {
  player: PlayerProfileDto;
  activeGame: ShelfEntryDto | null;
  dominantGenre: string | null;
  stats?: ProfileHeaderStats;
  progression?: PlayerProgressionSummary | null;
  onUpdateProfile: (payload: UpdateProfilePayload) => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
  onNavigateTab?: (tab: "geral" | "sessoes") => void;
}

export function ProfileHeaderCard({
  player,
  dominantGenre,
  progression,
  onUpdateProfile,
  onDeleteAccount,
}: ProfileHeaderCardProps) {
  const [editing, setEditing] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!successMessage) return;
    const timer = window.setTimeout(() => setSuccessMessage(null), 4500);
    return () => window.clearTimeout(timer);
  }, [successMessage]);

  const theme = resolveProfileTheme(player.avatarColor);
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

  return (
    <>
      <section className="relative pt-1 pb-2">

        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 flex-1 items-center gap-5">
            <div className="relative shrink-0">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={player.displayName}
                  data-testid="profile-avatar-image"
                  className="h-24 w-24 sm:h-28 sm:w-28 rounded-2xl border border-[#8B5CF6]/40 bg-[#0B0F17] object-cover"
                />
              ) : (
                <div
                  className={`flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-2xl border border-[#8B5CF6]/40 bg-gradient-to-br ${theme.avatarGradient} text-3xl sm:text-4xl font-bold text-white`}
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
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold uppercase tracking-wide text-white">
                  {player.displayName}
                </h1>
                <ProfileHeaderPrimaryArchetype archetypes={player.archetypes} />
              </div>

              <p className="font-hud-mono mt-0.5 text-xs text-slate-400">
                @{player.username}
              </p>

              {player.bio && (
                <p className="mt-1 max-w-xl text-sm text-slate-300">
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

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <ProfileHeaderRankPanel progression={progression} />

            <button
              type="button"
              onClick={() => {
                setSuccessMessage(null);
                setEditing(true);
              }}
              className="font-hud-mono shrink-0 rounded-md border border-white/15 bg-white/[0.04] px-3.5 py-2 text-[11px] font-medium uppercase tracking-wider text-slate-200 transition-colors hover:border-white/25 hover:bg-white/10 hover:text-white active:scale-[0.98]"
            >
              Editar perfil
            </button>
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

      <ProfileEditModal
        open={editing}
        onOpenChange={setEditing}
        player={player}
        dominantGenre={dominantGenre}
        onSave={onUpdateProfile}
        onDeleteAccount={onDeleteAccount}
        onSaved={() => setSuccessMessage("Perfil atualizado com sucesso!")}
      />
    </>
  );
}
