import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useProfileLayout } from "../api/profileLayoutApi";
import { setEdicao, useEdicao } from "../lib/profileEditStore";
import { NOMES } from "../lib/profileLayout";
import { CheckCircle2, SquarePen, MicOff } from "lucide-react";
import type {
  AnalyticsDto,
  PlayerProfileDto,
  PlayerProgressionSummary,
  PublicPlayingNowDto,
  PublicProfileDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { getAvatarInitials, formatAccountDateTimePtBr } from "../../../shared/lib/formatters";
import {
  ProfileEditModal,
  type UpdateProfilePayload,
} from "./ProfileEditModal";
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
  const edicao = useEdicao();
  const editando = isOwner && edicao.editando;
  const dados = isOwner && edicao.dados;
  const { nome, bio } = edicao;
  const { layout, save } = useProfileLayout();
  const ocultos = layout.hiddenBlocks;
  const silenciado = Boolean(player.silencedUntilUtc);
  const nomeAtual = (isOwner ? nome : undefined) ?? player.displayName;
  const bioAtual = (isOwner ? bio : undefined) ?? player.bio ?? "";
  const [saveError, setSaveError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!successMessage) return;
    const timer = window.setTimeout(() => setSuccessMessage(null), 4500);
    return () => window.clearTimeout(timer);
  }, [successMessage]);

  useEffect(() => {
    if (editando || !isOwner || !onUpdateProfile || (nome === undefined && bio === undefined)) return;
    setEdicao({ nome: undefined, bio: undefined });
    setSaveError(null);
    onUpdateProfile({
      displayName: (nome ?? player.displayName).trim() || player.displayName,
      bio: (bio ?? player.bio ?? "").trim(),
      favoritePlatform: player.favoritePlatform ?? "",
      avatarUrl: player.avatarUrl ?? null,
      ownedPlatforms: "ownedPlatforms" in player ? (player.ownedPlatforms ?? []) : undefined,
    })
      .then(() => setSuccessMessage("Perfil atualizado com sucesso!"))
      .catch((error) => setSaveError(error instanceof Error ? error.message : "Não foi possível salvar nome e bio."));
  }, [editando, isOwner, onUpdateProfile, nome, bio, player]);

  const avatarSrc = (player.avatarUrl ?? "").trim();

  const primaryPlatform = player.favoritePlatform?.trim() || null;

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
                <button type="button" onClick={() => setEdicao({ dados: true })} className="absolute inset-0 z-10 flex cursor-pointer items-center justify-center rounded-full text-sm font-semibold text-white" style={{ background: "rgb(0 0 0 / 0.6)", border: "1px dashed #8B5CF6" }}>
                  Trocar foto
                </button>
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
                <textarea data-campo aria-label="Bio" maxLength={280} rows={2} value={bioAtual} onChange={(e) => setEdicao({ bio: e.target.value })} placeholder="Conte algo sobre você" className="mt-1.5 max-w-xl resize-none text-sm text-slate-300" />
              ) : bioAtual ? (
                <p className="min-w-0 break-words mt-1.5 max-w-xl text-sm text-slate-400">{bioAtual}</p>
              ) : null}

              {primaryPlatform && (
                <div
                  className="font-hud-mono mt-2.5 flex flex-wrap items-center gap-1.5 [&_[data-testid=favorite-platform-card]]:bg-transparent [&_[data-testid=favorite-platform-card]]:px-0"
                  aria-label="Plataforma favorita"
                >
                  {editando && (
                    <button type="button" onClick={() => setEdicao({ dados: true })} className="cursor-pointer text-xs text-[#C4B5FD]">
                      Trocar ·
                    </button>
                  )}
                  <ProfileFavoritePlatformTag
                    favoritePlatform={player.favoritePlatform}
                    shelf={shelf}
                    isOwner={isOwner}
                    serverCompletedCount={favoritePlatformCompletedCount}
                  />
                </div>
              )}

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

        {successMessage && !dados && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-sm border border-[#10B981]/40 bg-[#10B981]/10 px-3.5 py-2.5 text-xs font-medium text-[#10B981]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}
      </section>

      {editando &&
        createPortal(
          <div className="fixed inset-x-0 bottom-0 z-40 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-3" style={{ background: "#141824", borderTop: "1px solid #8B5CF6" }}>
            <p className="text-sm text-zinc-200">{ocultos.length === 0 ? "Editando seu perfil. O que você ocultar aparece aqui." : "Trazer de volta:"}</p>
            {ocultos.map((id) => (
              <button key={id} type="button" onClick={() => save({ hiddenBlocks: ocultos.filter((o) => o !== id) })} className="cursor-pointer text-sm font-semibold text-[#C4B5FD] hover:text-white">
                + {NOMES[id]}
              </button>
            ))}
            <button type="button" onClick={() => setEdicao({ editando: false })} className="botao-principal cursor-pointer px-4 py-1.5 text-xs font-semibold" style={{ "--cor": "#C4B5FD" } as React.CSSProperties}>
              Concluir
            </button>
          </div>,
          document.body
        )}

      {isOwner && onUpdateProfile && "email" in player && (
        <ProfileEditModal
          open={dados}
          onOpenChange={(aberto) => setEdicao({ dados: aberto })}
          player={player}
          onSave={onUpdateProfile}
          onSaved={() => setSuccessMessage("Perfil atualizado com sucesso!")}
        />
      )}
    </>
  );
}
