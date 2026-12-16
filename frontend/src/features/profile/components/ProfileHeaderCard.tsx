import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Gamepad2,
  History,
  Pencil,
  Trophy,
} from "lucide-react";
import type {
  PlayerProfileDto,
  PlayerProgressionSummary,
  ShelfEntryDto,
} from "../../../shared/api/types";
import {
  computeRankProgressRatio,
  resolveRankCatalogItem,
} from "../../../shared/constants/ranks";
import {
  formatDurationCompact,
  getAvatarInitials,
} from "../../../shared/lib/formatters";
import {
  resolveBannerStyle,
  resolveProfileTheme,
} from "../lib/profileThemes";
import { ProfileBannerBackdrop } from "./ProfileBannerBackdrop";
import {
  ProfileEditModal,
  type UpdateProfilePayload,
} from "./ProfileEditModal";

export type { UpdateProfilePayload };

export interface ProfileHeaderStats {
  playingCount: number;
  completedCount: number;
  totalMinutes: number;
  totalSessions: number;
}

export interface ProfileHeaderCardProps {
  player: PlayerProfileDto;
  activeGame: ShelfEntryDto | null;
  dominantGenre: string | null;
  stats?: ProfileHeaderStats;
  progression?: PlayerProgressionSummary | null;
  onUpdateProfile: (payload: UpdateProfilePayload) => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
  onNavigateTab?: (tab: "geral" | "sessoes" | "amigos") => void;
}

const DEFAULT_PROGRESSION: PlayerProgressionSummary = {
  rankTier: 1,
  maxRankTier: 11,
  rankTitle: "Noob",
  nextRankTitle: "Casual",
  totalXp: 0,
  totalCompletedRuns: 0,
  totalUniqueCompletedGames: 0,
  totalReplays: 0,
  distinctGenres: 0,
  distinctPlatforms: 0,
  totalPlatinums: 0,
  nextRank: {
    requiredRuns: 5,
    requiredGenres: 2,
    requiredPlatforms: 1,
    requiredPlatinums: 0,
  },
};

export function ProfileHeaderCard({
  player,
  activeGame,
  dominantGenre,
  stats,
  progression,
  onUpdateProfile,
  onDeleteAccount,
  onNavigateTab,
}: ProfileHeaderCardProps) {
  const [editing, setEditing] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!successMessage) return;
    const timer = window.setTimeout(() => setSuccessMessage(null), 4500);
    return () => window.clearTimeout(timer);
  }, [successMessage]);

  const theme = resolveProfileTheme(player.avatarColor);
  const bannerStyle = resolveBannerStyle(player.bannerStyle);
  const genreBadge = dominantGenre ?? player.favoriteGenre;
  const avatarSrc = (player.avatarUrl ?? "").trim();
  const effectiveProgression = progression ?? DEFAULT_PROGRESSION;
  const currentRank = resolveRankCatalogItem(effectiveProgression.rankTier);
  const formattedXp = new Intl.NumberFormat("pt-BR").format(
    effectiveProgression.totalXp
  );
  const xpProgressPct = Math.round(
    computeRankProgressRatio(effectiveProgression) * 100
  );

  return (
    <>
      <section className="hud-panel hud-brackets relative overflow-hidden rounded-sm p-6 sm:p-7 shadow-2xl">
        <ProfileBannerBackdrop
          bannerStyle={bannerStyle}
          theme={theme}
          activeGame={activeGame}
          includeTestIds
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-stretch lg:justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-start gap-5 min-w-0 flex-1">
            {/* Avatar estático do perfil */}
            <div className="relative shrink-0 self-start">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={player.displayName}
                  data-testid="profile-avatar-image"
                  className={`h-22 w-22 rounded-sm border-2 ${theme.avatarBorder} object-cover bg-[#06070A] shadow-lg`}
                />
              ) : (
                <div
                  className={`font-pixel h-22 w-22 rounded-sm border-2 ${theme.avatarBorder} bg-gradient-to-br ${theme.avatarGradient} flex items-center justify-center text-2xl font-bold text-white shadow-lg`}
                >
                  {getAvatarInitials(player.displayName)}
                </div>
              )}

              <span
                aria-hidden="true"
                className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-[3px] border-2 border-[#06070A] bg-[#10B981]"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <p
                  className={`font-hud-mono text-[10px] uppercase tracking-widest ${theme.accentText}`}
                >
                  [ GAMER CARD // PERFIL ]
                </p>
                {player.gamerTitle && (
                  <span
                    className={`font-hud-mono rounded-sm border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${theme.accentBadge}`}
                  >
                    {player.gamerTitle}
                  </span>
                )}
                <span
                  title={
                    player.isPublicProfile
                      ? "Perfil público na comunidade"
                      : "Perfil privado"
                  }
                  className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-white/[0.08] bg-[#06070A]/75 px-1.5 py-0.5 text-[10px] text-zinc-400"
                >
                  {player.isPublicProfile ? (
                    <>
                      <Eye className="h-3 w-3 text-[#10B981]" />
                      <span>Público</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3 w-3 text-zinc-500" />
                      <span>Privado</span>
                    </>
                  )}
                </span>
              </div>

              <div className="space-y-0.5">
                <h1 className="font-pixel text-2xl sm:text-3xl font-bold tracking-tight text-zinc-100">
                  {player.displayName}
                </h1>
                <p className={`font-hud-mono text-sm ${theme.accentText}`}>
                  @{player.username}
                </p>
              </div>

              {player.bio && (
                <p className="max-w-xl text-sm leading-relaxed text-zinc-300">
                  {player.bio}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {player.favoritePlatform && (
                  <span
                    className={`font-hud-mono rounded-sm border px-2.5 py-1 text-[11px] font-semibold ${theme.accentBadge}`}
                  >
                    [ {player.favoritePlatform.toUpperCase()} ]
                  </span>
                )}
                {genreBadge && (
                  <span className="font-hud-mono rounded-sm border border-[#8B5CF6]/40 bg-[#06070A]/80 px-2.5 py-1 text-[11px] font-semibold text-[#C4B5FD]">
                    [ {genreBadge.toUpperCase()} ]
                  </span>
                )}
                {activeGame && activeGame.status === "jogando-agora" && (
                  <span className="font-hud-mono max-w-xs truncate rounded-sm border border-[#10B981]/40 bg-[#10B981]/10 px-2.5 py-1 text-[11px] font-semibold text-[#10B981]">
                    [ JOGANDO: {activeGame.title.toUpperCase()} ]
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-start lg:items-end justify-between gap-4 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSuccessMessage(null);
                setEditing(true);
              }}
              className="hud-cut-sm font-hud-mono inline-flex shrink-0 items-center gap-1.5 border border-white/[0.14] bg-[#06070A]/90 px-2.5 py-1 text-[11px] font-semibold text-zinc-100 transition-all hover:border-[#38BDF8]/65 hover:bg-[#38BDF8]/15 hover:text-white active:scale-[0.98]"
            >
              <Pencil className="h-3 w-3 text-[#38BDF8]" />
              <span>Editar perfil</span>
            </button>

            {/* Badge de nível, nível atual e linha de XP (alinhados à direita, sem caixa e não clicável) */}
            <div
              data-testid="profile-level-card"
              className="flex w-full min-w-[230px] max-w-[280px] items-center gap-3.5"
            >
              <img
                src={currentRank.badgeSrc}
                alt={`Badge nível ${currentRank.title}`}
                data-testid="profile-level-badge"
                className="h-14 w-14 shrink-0 object-contain drop-shadow-[0_0_12px_rgba(56,189,248,0.28)]"
              />

              <div className="min-w-0 flex-1 space-y-1">
                <span className="font-hud-mono block text-[10px] font-semibold uppercase tracking-wider text-[#38BDF8]">
                  NÍVEL {currentRank.tier}/{effectiveProgression.maxRankTier}
                </span>

                <p className="font-pixel truncate text-base font-bold leading-none text-zinc-100">
                  {currentRank.title}
                </p>

                <div className="space-y-1 pt-0.5">
                  <div className="flex items-center justify-between gap-2 font-hud-mono text-[10px] tabular-nums">
                    <span className="font-semibold text-[#C084FC]">
                      {formattedXp} XP
                    </span>
                    <span className="truncate text-zinc-400">
                      {effectiveProgression.nextRankTitle
                        ? `Próx: ${effectiveProgression.nextRankTitle}`
                        : "Topo máximo"}
                    </span>
                  </div>
                  <div
                    data-testid="profile-xp-bar"
                    className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]"
                  >
                    <div
                      data-testid="profile-xp-bar-fill"
                      className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#8B5CF6] to-[#10B981]"
                      style={{ width: `${xpProgressPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Faixa compacta de telemetria interativa integrada ao Gamer Card */}
        {stats && (
          <div className="relative z-10 mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/[0.08] pt-4">
            <Link
              to="/estante/jogando-agora"
              className="font-hud-mono inline-flex items-center gap-2 text-xs text-zinc-300 transition-colors hover:text-[#10B981]"
            >
              <Gamepad2 className="h-3.5 w-3.5 text-[#10B981]" />
              <span className="font-bold text-zinc-100 tabular-nums">
                {stats.playingCount}
              </span>
              <span className="text-[11px] text-zinc-400">jogando</span>
            </Link>

            <Link
              to="/estante?status=zerado"
              className="font-hud-mono inline-flex items-center gap-2 text-xs text-zinc-300 transition-colors hover:text-[#C4B5FD]"
            >
              <Trophy className="h-3.5 w-3.5 text-[#8B5CF6]" />
              <span className="font-bold text-zinc-100 tabular-nums">
                {stats.completedCount}
              </span>
              <span className="text-[11px] text-zinc-400">
                {stats.completedCount === 1 ? "concluída" : "concluídas"}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => onNavigateTab?.("sessoes")}
              className="font-hud-mono inline-flex items-center gap-2 text-xs text-zinc-300 transition-colors hover:text-[#38BDF8]"
            >
              <History className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span className="font-bold text-zinc-100 tabular-nums">
                {stats.totalSessions}
              </span>
              <span className="text-[11px] text-zinc-400">
                {stats.totalSessions === 1 ? "sessão" : "sessões"}
              </span>
            </button>

            <div className="font-hud-mono inline-flex items-center gap-2 text-xs text-zinc-300">
              <Clock className="h-3.5 w-3.5 text-zinc-400" />
              <span className="font-bold text-zinc-100 tabular-nums">
                {stats.totalMinutes > 0
                  ? formatDurationCompact(stats.totalMinutes)
                  : "0m"}
              </span>
              <span className="text-[11px] text-zinc-400">registrados</span>
            </div>
          </div>
        )}

        {successMessage && !editing && (
          <div
            role="status"
            className="relative z-10 mt-4 flex items-center gap-2 rounded-sm border border-[#10B981]/40 bg-[#10B981]/10 px-3.5 py-2.5 text-xs font-medium text-[#10B981]"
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
        activeGame={activeGame}
        dominantGenre={dominantGenre}
        onSave={onUpdateProfile}
        onDeleteAccount={onDeleteAccount}
        onSaved={() => setSuccessMessage("Perfil atualizado com sucesso!")}
      />
    </>
  );
}
