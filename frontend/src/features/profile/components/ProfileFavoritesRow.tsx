import { coverSrcSet } from "../../../shared/lib/formatters";
import { SectionTitle } from "./SectionTitle";
import { useMemo, useState } from "react";
import { Plus, Star, Zap } from "lucide-react";
import type {
  ProfileFavoritesDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import {
  ProfileFavoriteSelectorModal,
  type FavoriteSelectionResult,
  type FavoriteSlotKind,
} from "./ProfileFavoriteSelectorModal";
import type { UpdateShowcasePayload } from "../api/profileApi";

export interface ProfileFavoritesRowProps {
  favorites?: ProfileFavoritesDto | null;
  shelf: ShelfEntryDto[];
  isOwner?: boolean;
  onUpdateShowcase?: (payload: UpdateShowcasePayload) => Promise<void>;
}

function FourPointSparkleIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M8 0.5C8.35 4.45 11.55 7.65 15.5 8C11.55 8.35 8.35 11.55 8 15.5C7.65 11.55 4.45 8.35 0.5 8C4.45 7.65 7.65 4.45 8 0.5Z" />
    </svg>
  );
}

function getGameSubtitle(
  shelf: ShelfEntryDto[],
  gameId: string | null | undefined,
  preferDeveloper: boolean
): string | null {
  if (!gameId) return null;
  const entry = shelf.find((item) => item.gameId === gameId);
  if (!entry) return null;

  if (preferDeveloper) {
    if (entry.developer) return entry.developer;
    if (entry.releaseYear > 0) return `${entry.releaseYear}`;
    const runsCount = entry.runs?.length ?? 0;
    if (runsCount > 0) {
      return `${runsCount} ${runsCount === 1 ? "campanha jogada" : "campanhas jogadas"}`;
    }
    return null;
  }

  const campaignsCount =
    entry.runs && entry.runs.length > 0
      ? entry.runs.length
      : entry.status !== "quero-jogar"
        ? 1
        : 0;
  if (campaignsCount > 0) {
    return `${campaignsCount} ${
      campaignsCount === 1 ? "campanha jogada" : "campanhas jogadas"
    }`;
  }
  return entry.releaseYear > 0 ? `${entry.releaseYear}` : null;
}

function getFranchiseSubtitle(
  shelf: ShelfEntryDto[],
  slug: string | null | undefined,
  name: string | null | undefined
): string | null {
  if (!slug && !name) return null;
  const normalizedSlug = slug?.trim().toLowerCase() ?? "";
  const normalizedName = name?.trim().toLowerCase() ?? "";

  let playedCount = 0;
  for (const entry of shelf) {
    const entrySlug = entry.franchiseSlug?.trim().toLowerCase() ?? "";
    const entryName = entry.franchiseName?.trim().toLowerCase() ?? "";
    const matches =
      (normalizedSlug && entrySlug === normalizedSlug) ||
      (normalizedName && entryName === normalizedName);
    if (!matches) continue;

    if (entry.status !== "quero-jogar" || (entry.runs?.length ?? 0) > 0) {
      playedCount += 1;
    }
  }

  if (playedCount > 0) {
    return `Franquia · ${playedCount} ${
      playedCount === 1 ? "jogo jogado" : "jogos jogados"
    }`;
  }
  return "Franquia";
}

interface SlotCardConfig {
  key: FavoriteSlotKind;
  hudTag: string;
  emptyPrompt: string;
  title: string | null;
  subtitle: string | null;
  coverUrl: string | null;
}

export function ProfileFavoritesRow({
  favorites,
  shelf,
  isOwner = true,
  onUpdateShowcase,
}: ProfileFavoritesRowProps) {
  const [editingSlot, setEditingSlot] = useState<FavoriteSlotKind | null>(null);

  const slots: SlotCardConfig[] = useMemo(
    () => [
      {
        key: "favoriteGame",
        hudTag: "Jogo favorito",
        emptyPrompt: "Selecionar jogo",
        title: favorites?.favoriteGame?.title ?? null,
        subtitle: getGameSubtitle(shelf, favorites?.favoriteGame?.id, false),
        coverUrl: favorites?.favoriteGame?.coverUrl ?? null,
      },
      {
        key: "favoriteFranchise",
        hudTag: "Franquia favorita",
        emptyPrompt: "Selecionar franquia",
        title: favorites?.favoriteFranchise?.name ?? null,
        subtitle: getFranchiseSubtitle(
          shelf,
          favorites?.favoriteFranchise?.slug,
          favorites?.favoriteFranchise?.name
        ),
        coverUrl: favorites?.favoriteFranchise?.coverUrl ?? null,
      },
      {
        key: "guiltyPleasure",
        hudTag: "Guilty pleasure",
        emptyPrompt: "Selecionar jogo",
        title: favorites?.guiltyPleasure?.title ?? null,
        subtitle: getGameSubtitle(shelf, favorites?.guiltyPleasure?.id, true),
        coverUrl: favorites?.guiltyPleasure?.coverUrl ?? null,
      },
    ],
    [favorites, shelf]
  );

  const handleSelect = async (
    slot: FavoriteSlotKind,
    result: FavoriteSelectionResult
  ) => {
    if (!onUpdateShowcase) return;

    const nextFavoriteGameId =
      slot === "favoriteGame"
        ? (result.game?.id ?? null)
        : (favorites?.favoriteGame?.id ?? null);
    const nextGuiltyPleasureId =
      slot === "guiltyPleasure"
        ? (result.game?.id ?? null)
        : (favorites?.guiltyPleasure?.id ?? null);
    const nextFranchiseSlug =
      slot === "favoriteFranchise"
        ? (result.franchise?.slug ?? null)
        : (favorites?.favoriteFranchise?.slug ?? null);
    const nextFranchiseName =
      slot === "favoriteFranchise"
        ? (result.franchise?.name ?? null)
        : (favorites?.favoriteFranchise?.name ?? null);

    await onUpdateShowcase({
      favoriteGameId: nextFavoriteGameId,
      favoriteFranchiseSlug: nextFranchiseSlug,
      favoriteFranchiseName: nextFranchiseName,
      guiltyPleasureGameId: nextGuiltyPleasureId,
    });
  };

  const renderSlotIcon = (slot: FavoriteSlotKind, className: string) => {
    if (slot === "favoriteGame") {
      return <Star className={className} fill="currentColor" />;
    }
    if (slot === "favoriteFranchise") {
      return <FourPointSparkleIcon className={className} />;
    }
    return <Zap className={className} fill="currentColor" />;
  };

  const editingHasValue = Boolean(
    editingSlot && slots.find((s) => s.key === editingSlot)?.title
  );

  return (
    <>
      <section
        aria-label="Favoritos"
        className="flex flex-col gap-4"
      >
        <div>
          <SectionTitle titulo="Favoritos" />

          <div className="mt-4 grid max-w-[600px] grid-cols-3 gap-3 sm:gap-5 xl:max-w-none">
            {slots.map((slot) => {
              const isFilled = Boolean(slot.title);
              const isEditable = Boolean(isOwner && onUpdateShowcase);

              if (!isFilled) {
                return (
                  <div key={slot.key} className="flex min-w-0 flex-col">
                    <div
                      className={`mb-2 flex items-center gap-1.5 font-hud-mono text-[11px] text-slate-400`}
                    >
                      {renderSlotIcon(slot.key, "h-3.5 w-3.5 shrink-0")}
                      <span className="leading-tight">{slot.hudTag}</span>
                    </div>

                    {isEditable ? (
                      <button
                        type="button"
                        onClick={() => setEditingSlot(slot.key)}
                        className="group flex aspect-[2/3] w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-white/[0.14] bg-[#111622] p-3 text-center hover:bg-white/[0.03] hover:border-[#8B5CF6]/50 transition-all duration-200"
                      >
                        <Plus className="h-5 w-5 text-slate-400 group-hover:text-slate-200" />
                        <span className="text-xs font-medium text-slate-400 group-hover:text-slate-200">
                          {slot.emptyPrompt}
                        </span>
                      </button>
                    ) : (
                      <div className="flex aspect-[2/3] w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-white/[0.12] bg-[#111622] p-3 text-center">
                        {renderSlotIcon(slot.key, "h-5 w-5 text-slate-600")}
                        <span className="text-xs text-slate-500">
                          Não definido
                        </span>
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <div key={slot.key} className="group flex min-w-0 flex-col">
                  <div
                    className={`mb-2 flex items-center gap-1.5 font-hud-mono text-[11px] text-slate-400`}
                  >
                    {renderSlotIcon(slot.key, "h-3.5 w-3.5 shrink-0")}
                    <span className="leading-tight">{slot.hudTag}</span>
                  </div>

                  <div className="relative aspect-[2/3] w-full overflow-hidden rounded-md bg-[#111622] transition-all duration-200 hover:-translate-y-0.5">
                    {isEditable ? (
                      <button
                        type="button"
                        onClick={() => setEditingSlot(slot.key)}
                        title={`Alterar ${slot.hudTag.toLowerCase()}`}
                        className="block h-full w-full cursor-pointer text-left focus:outline-none"
                      >
                        {slot.coverUrl ? (
                          <img
                            src={slot.coverUrl}
                            srcSet={coverSrcSet(slot.coverUrl)}
                            alt={slot.title ?? slot.hudTag}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-[#111622] text-slate-500">
                            {renderSlotIcon(slot.key, "h-6 w-6")}
                          </div>
                        )}
                      </button>
                    ) : slot.coverUrl ? (
                      <img
                        src={slot.coverUrl}
                        srcSet={coverSrcSet(slot.coverUrl)}
                        alt={slot.title ?? slot.hudTag}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[#111622] text-slate-500">
                        {renderSlotIcon(slot.key, "h-6 w-6")}
                      </div>
                    )}
                  </div>
                  <div className="mt-2 min-w-0">
                  <p className="line-clamp-2 text-sm font-semibold text-[#F8FAFC]">
                    {slot.title}
                  </p>
                  {slot.subtitle && (
                    <p className="font-hud-mono text-xs text-slate-400">
                      {slot.subtitle}
                    </p>
                  )}
                  </div>
                </div>
              );
            })}

          </div>
        </div>
      </section>

      {editingSlot && (
        <ProfileFavoriteSelectorModal
          slot={editingSlot}
          shelf={shelf}
          hasCurrentValue={editingHasValue}
          onClose={() => setEditingSlot(null)}
          onSelect={handleSelect}
        />
      )}

    </>
  );
}
