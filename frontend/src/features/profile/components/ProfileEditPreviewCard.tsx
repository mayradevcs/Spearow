import { Sparkles } from "lucide-react";
import type { PlayerProfileDto } from "../../../shared/api/types";
import { getAvatarInitials } from "../../../shared/lib/formatters";
import type { ProfileThemeSpec } from "../lib/profileThemes";

export interface ProfileEditPreviewCardProps {
  player: PlayerProfileDto;
  theme: ProfileThemeSpec;
  previewAvatarUrl: string;
  previewName: string;
  gamerTitle: string;
  bio: string;
  favoritePlatform: string;
  genreBadge: string | null;
  isPublicProfile: boolean;
}

export function ProfileEditPreviewCard({
  player,
  theme,
  previewAvatarUrl,
  previewName,
  gamerTitle,
  bio,
  favoritePlatform,
  genreBadge,
  isPublicProfile,
}: ProfileEditPreviewCardProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-zinc-400">
          <Sparkles className="h-3 w-3 text-[#38BDF8]" />
          Preview ao vivo
        </span>
        <span className="font-hud-mono text-[10px] text-zinc-500">
          {isPublicProfile ? "Perfil Público" : "Perfil Privado"}
        </span>
      </div>

      <div
        data-testid="profile-editor-preview"
        className="relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#0B0F17]/90 p-4"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{ backgroundImage: theme.radialAura }}
        />

        <div className="relative z-10 flex items-center gap-4">
          <div className="relative shrink-0">
            {previewAvatarUrl ? (
              <img
                src={previewAvatarUrl}
                alt={previewName}
                className={`h-14 w-14 rounded-xl border ${theme.avatarBorder} object-cover bg-[#0B0F17]`}
              />
            ) : (
              <div
                className={`flex h-14 w-14 items-center justify-center rounded-xl border ${theme.avatarBorder} bg-gradient-to-br ${theme.avatarGradient} text-lg font-bold text-white`}
              >
                {getAvatarInitials(previewName)}
              </div>
            )}
            <span
              aria-hidden="true"
              className="absolute -bottom-1 -right-1 h-3 w-3 rounded-full border-2 border-[#111622] bg-[#10B981]"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-lg font-bold text-zinc-100">
                {previewName}
              </p>
              <span className={`font-hud-mono text-xs ${theme.accentText}`}>
                @{player.username}
              </span>
            </div>

            {gamerTitle.trim() && (
              <p
                className={`font-hud-mono inline-block rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${theme.accentBadge}`}
              >
                {gamerTitle.trim()}
              </p>
            )}

            {bio.trim() && (
              <p className="line-clamp-1 max-w-md text-[11px] text-zinc-300">
                {bio.trim()}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span
                className={`font-hud-mono rounded-md border px-2 py-0.5 text-[10px] font-medium ${theme.accentBadge}`}
              >
                {favoritePlatform}
              </span>
              {genreBadge && (
                <span className="font-hud-mono rounded-md bg-[#161C2B] px-2 py-0.5 text-[10px] font-medium text-zinc-300">
                  {genreBadge}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
