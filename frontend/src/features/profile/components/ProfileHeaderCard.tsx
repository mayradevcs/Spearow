import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useProfileLayout } from "../api/profileLayoutApi";
import { resetEdicao, setEdicao, useEdicao } from "../lib/profileEditStore";
import { CheckCircle2, SquarePen, MicOff, X } from "lucide-react";
import type {
  AnalyticsDto,
  PlayerProfileDto,
  PlayerProgressionSummary,
  PublicPlayingNowDto,
  PublicProfileDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { getAvatarInitials, formatAccountDateTimePtBr } from "../../../shared/lib/formatters";
import type { UpdateProfilePayload } from "../api/profileApi";
import { MAX_BIO_LENGTH } from "../../../shared/constants/profile";
import { normalizeProfilePlatform, PROFILE_PLATFORMS } from "../../../shared/constants/platforms";
import { ProfileAvatarEditor } from "./ProfileAvatarEditor";
import { ProfileFavoritePlatformTag } from "./ProfileFavoritePlatformTag";
import { ProfileHeaderFooterMeta } from "./ProfileHeaderFooterMeta";
import { ProfileHeaderPlayingNowCard, resolveRecentPlayingNow } from "./ProfileHeaderPlayingNowCard";
import { ProfileHeaderRankPanel } from "./ProfileHeaderRankPanel";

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
  headerActionSlot,
  onUpdateProfile,
  onOpenCampaignDrawer,
  onOpenRankModal,
}: ProfileHeaderCardProps) {
  const edicao = useEdicao();
  const editando = isOwner && edicao.editando;
  const { nome, bio, foto, plataforma, outras } = edicao;
  const silenciado = Boolean(player.silencedUntilUtc);
  const { layout, loaded, save } = useProfileLayout();
  const platinasAntes = useRef<string[] | null>(null);
  if (!editando || !platinasAntes.current) platinasAntes.current = loaded ? layout.pinnedPlatinums : null;
  const cancelar = () => {
    if (platinasAntes.current && layout.pinnedPlatinums !== platinasAntes.current) save({ pinnedPlatinums: platinasAntes.current });
    resetEdicao();
  };
  const nomeAtual = (isOwner ? nome : undefined) ?? player.displayName;
  const bioAtual = (isOwner ? bio : undefined) ?? player.bio ?? "";
  const [saveError, setSaveError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!successMessage) return;
    const timer = window.setTimeout(() => setSuccessMessage(null), 7000);
    return () => window.clearTimeout(timer);
  }, [successMessage]);

  useEffect(() => {
    if (salvando || editando || !isOwner || !onUpdateProfile || [nome, bio, foto, plataforma, outras].every((v) => v === undefined)) return;
    setSalvando(true);
    setSaveError(null);
    onUpdateProfile({
      displayName: (nome ?? player.displayName).trim() || player.displayName,
      bio: (bio ?? player.bio ?? "").trim(),
      favoritePlatform: plataforma ?? player.favoritePlatform ?? "",
      avatarUrl: foto === undefined ? (player.avatarUrl ?? null) : foto || null,
      ownedPlatforms: outras ?? ("ownedPlatforms" in player ? (player.ownedPlatforms ?? []) : undefined),
    })
      .then(() => {
        setEdicao({ nome: undefined, bio: undefined, foto: undefined, plataforma: undefined, outras: undefined });
        setSuccessMessage("Perfil atualizado com sucesso!");
      })
      .catch((error) => {
        setEdicao({ editando: true });
        setSaveError(error instanceof Error ? error.message : "Não foi possível salvar as alterações do perfil.");
      })
      .finally(() => setSalvando(false));
  }, [salvando, editando, isOwner, onUpdateProfile, nome, bio, foto, plataforma, outras, player]);

  const avatarSrc = ((isOwner ? foto : undefined) ?? player.avatarUrl ?? "").trim();

  const primaryPlatform = (isOwner ? plataforma : undefined) ?? (player.favoritePlatform?.trim() || null);
  const opcaoFavorita = normalizeProfilePlatform(primaryPlatform) ?? primaryPlatform ?? "";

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
        {player.silencedUntilUtc && (
          <p className="font-hud-mono mb-4 flex flex-wrap items-center gap-3 border-l-4 border-amber-400 pl-3 text-sm text-zinc-300">
            <span className="hud-cut-sm inline-flex items-center gap-1.5 bg-amber-400 px-3 py-1 font-bold uppercase tracking-wider text-[#1A1200]">
              <MicOff className="h-4 w-4" /> Silenciado
            </span>
            pela moderação até {formatAccountDateTimePtBr(player.silencedUntilUtc)}
          </p>
        )}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 flex-1 items-start gap-5 sm:items-center sm:gap-6">
            <div className="relative shrink-0">
              {editando && (
                <ProfileAvatarEditor hasPhoto={Boolean(avatarSrc)} onChange={(next) => setEdicao({ foto: next })} onError={setSaveError} />
              )}
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={player.displayName}
                  data-testid="profile-avatar-image"
                  className="h-28 w-28 rounded-full border border-white/10 bg-[#111622] object-cover sm:h-36 sm:w-36 lg:h-40 lg:w-40"
                />
              ) : (
                <div
                  className="flex h-28 w-28 items-center justify-center rounded-full border border-white/10 bg-[#111622] text-4xl font-bold text-[#7DD3FC] sm:h-36 sm:w-36 sm:text-5xl lg:h-40 lg:w-40"
                >
                  {getAvatarInitials(player.displayName)}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2.5">
                {editando && !silenciado ? (
                  <input data-campo aria-label="Nome" maxLength={60} value={nomeAtual} onChange={(e) => setEdicao({ nome: e.target.value })} className="text-2xl font-bold tracking-tight text-[#F8FAFC]" style={{ width: "18rem" }} />
                ) : (
                  <h1 className="min-w-0 break-words text-2xl font-bold tracking-tight text-[#F8FAFC]">{nomeAtual}</h1>
                )}
                <span className="text-xs text-slate-400">
                  @{player.username}
                </span>
                {isOwner && onUpdateProfile ? (
                  <button
                    type="button"
                    onClick={() => setEdicao({ editando: !editando })}
                    disabled={salvando}
                    aria-label="Editar perfil"
                    title="Editar perfil"
                    className="shrink-0 self-center p-1 text-slate-400 transition-colors hover:text-[#D8B4FE]"
                  >
                    <SquarePen className="h-4 w-4" />
                  </button>
                ) : (
                  headerActionSlot ?? null
                )}
              </div>

              {editando && !silenciado ? (
                <textarea data-campo aria-label="Bio" maxLength={MAX_BIO_LENGTH} rows={2} value={bioAtual} onChange={(e) => setEdicao({ bio: e.target.value })} placeholder="Conte algo sobre você" className="mt-1.5 max-w-xl resize-none text-sm text-slate-300" />
              ) : bioAtual ? (
                <p className="min-w-0 break-words mt-1.5 max-w-xl text-sm text-slate-400">{bioAtual}</p>
              ) : null}

              {editando ? (
                <label className="font-hud-mono mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                  Plataforma favorita:
                  <select value={opcaoFavorita} onChange={(e) => setEdicao({ plataforma: e.target.value })} className="cursor-pointer rounded-sm bg-[#111622] px-2 py-1 font-semibold text-[#C4B5FD]" style={{ border: "1px dashed #8B5CF6" }}>
                    {!opcaoFavorita && <option value="">Escolher</option>}
                    {[...new Set([...PROFILE_PLATFORMS, opcaoFavorita])].filter(Boolean).map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </label>
              ) : primaryPlatform ? (
                <div
                  className="font-hud-mono mt-2.5 flex flex-wrap items-center gap-1.5 [&_[data-testid=favorite-platform-card]]:bg-transparent [&_[data-testid=favorite-platform-card]]:px-0"
                  aria-label="Plataforma favorita"
                >
                  <ProfileFavoritePlatformTag
                    favoritePlatform={primaryPlatform}
                  />
                </div>
              ) : null}

              <ProfileHeaderFooterMeta
                createdAtUtc={player.createdAtUtc}
                friendsCount={friendsCount}
                lastSessionAtUtc={player.lastSessionAtUtc}
                shelf={shelf}
                analytics={analytics}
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

        {saveError && (
          <p role="alert" className="mt-4 text-xs text-rose-300">{saveError}</p>
        )}

        {successMessage && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-sm border border-[#10B981]/40 bg-[#10B981]/10 px-3.5 py-2.5 text-xs font-medium text-[#10B981]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMessage}</span>
            <button type="button" aria-label="Fechar aviso" onClick={() => setSuccessMessage(null)} className="ml-auto cursor-pointer p-1 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </section>

      {editando &&
        createPortal(
          <div className="fixed inset-x-0 bottom-0 z-40 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-3" style={{ background: "#141824", borderTop: "1px solid #8B5CF6" }}>
            <p className="text-sm text-zinc-200">Editando seu perfil.</p>
            <button type="button" onClick={cancelar} className="cursor-pointer px-6 py-2 text-sm font-semibold text-slate-300 hover:text-white">
              Cancelar
            </button>
            <button type="button" onClick={() => setEdicao({ editando: false })} className="botao-principal cursor-pointer px-6 py-2 text-sm font-semibold" style={{ "--cor": "#C4B5FD" } as React.CSSProperties}>
              Salvar
            </button>
          </div>,
          document.body
        )}
    </>
  );
}
