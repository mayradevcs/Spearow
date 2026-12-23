import { useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Gamepad2, Plus, Star, Trash2, X, Zap } from "lucide-react";
import type {
  ProfileFavoritesDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import {
  normalizeRunPlatform,
  PROFILE_PLATFORMS,
} from "../../../shared/constants/platforms";
import {
  ProfileFavoriteSelectorModal,
  type FavoriteSelectionResult,
  type FavoriteSlotKind,
} from "./ProfileFavoriteSelectorModal";

export interface ProfileFavoritesRowProps {
  favorites?: ProfileFavoritesDto | null;
  favoritePlatform?: string | null;
  shelf: ShelfEntryDto[];
  isOwner?: boolean;
  onUpdateShowcase?: (payload: {
    favoriteGameId: string | null;
    favoriteFranchiseSlug: string | null;
    favoriteFranchiseName: string | null;
    guiltyPleasureGameId: string | null;
  }) => Promise<void>;
  onSelectFavoritePlatform?: (platform: string) => Promise<void>;
}

function countCompletedOnPlatform(
  shelf: ShelfEntryDto[],
  platform: string | null | undefined
): number {
  const normalizedTarget = (
    normalizeRunPlatform(platform) ?? platform ?? ""
  )
    .trim()
    .toLowerCase();
  if (!normalizedTarget) return 0;

  let count = 0;
  for (const entry of shelf) {
    if (entry.runs && entry.runs.length > 0) {
      for (const run of entry.runs) {
        if (run.status !== "finalizados") continue;
        const runPlat = (normalizeRunPlatform(run.platform) ?? run.platform)
          .trim()
          .toLowerCase();
        if (runPlat === normalizedTarget) count += 1;
      }
    } else if (entry.status === "finalizados") {
      const rawPlat = entry.playedPlatform ?? entry.platform;
      const entryPlat = (normalizeRunPlatform(rawPlat) ?? rawPlat)
        .trim()
        .toLowerCase();
      if (entryPlat === normalizedTarget) count += 1;
    }
  }
  return count;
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
  preferYear: boolean
): string | null {
  if (!gameId) return null;
  const entry = shelf.find((item) => item.gameId === gameId);
  if (!entry) return null;

  if (preferYear) {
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
  accentHex: string;
  tagTextClass: string;
  title: string | null;
  subtitle: string | null;
  coverUrl: string | null;
}

export function ProfileFavoritesRow({
  favorites,
  favoritePlatform,
  shelf,
  isOwner = true,
  onUpdateShowcase,
  onSelectFavoritePlatform,
}: ProfileFavoritesRowProps) {
  const [editingSlot, setEditingSlot] = useState<FavoriteSlotKind | null>(null);
  const [editingPlatform, setEditingPlatform] = useState(false);
  const [savingPlatform, setSavingPlatform] = useState(false);

  const slots: SlotCardConfig[] = useMemo(
    () => [
      {
        key: "favoriteGame",
        hudTag: "JOGO FAVORITO",
        emptyPrompt: "Selecionar jogo",
        accentHex: "#A78BFA",
        tagTextClass: "text-[#A78BFA]",
        title: favorites?.favoriteGame?.title ?? null,
        subtitle: getGameSubtitle(shelf, favorites?.favoriteGame?.id, false),
        coverUrl: favorites?.favoriteGame?.coverUrl ?? null,
      },
      {
        key: "favoriteFranchise",
        hudTag: "FRANQUIA FAVORITA",
        emptyPrompt: "Selecionar franquia",
        accentHex: "#38BDF8",
        tagTextClass: "text-[#38BDF8]",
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
        hudTag: "GUILTY PLEASURE",
        emptyPrompt: "Selecionar jogo",
        accentHex: "#F43F5E",
        tagTextClass: "text-[#F43F5E]",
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

  const resolvedPlatform = favoritePlatform?.trim() || null;
  const completedOnFavoritePlatform = useMemo(
    () => countCompletedOnPlatform(shelf, resolvedPlatform),
    [shelf, resolvedPlatform]
  );
  const showCompletedPlatformCount = isOwner || shelf.length > 0;

  const handleChoosePlatform = async (platform: string) => {
    if (!onSelectFavoritePlatform || savingPlatform) return;
    setSavingPlatform(true);
    try {
      await onSelectFavoritePlatform(platform);
      setEditingPlatform(false);
    } finally {
      setSavingPlatform(false);
    }
  };

  return (
    <>
      <section
        aria-label="Favoritos"
        className="flex flex-col justify-between gap-4"
      >
        <div>
          <div className="space-y-0.5">
            <h2 className="font-hud-mono text-xs font-semibold uppercase tracking-wider text-slate-300">
              # FAVORITOS
            </h2>
            <p className="text-xs text-slate-400">Destaques do Catálogo</p>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3.5">
            {slots.map((slot) => {
              const isFilled = Boolean(slot.title);
              const isEditable = Boolean(isOwner && onUpdateShowcase);

              if (!isFilled) {
                return (
                  <div key={slot.key} className="flex min-w-0 flex-col">
                    <div
                      className={`mb-2 flex items-center gap-1.5 font-hud-mono text-[11px] font-semibold uppercase tracking-wider ${slot.tagTextClass}`}
                    >
                      {renderSlotIcon(slot.key, "h-3.5 w-3.5 shrink-0")}
                      <span className="truncate">{slot.hudTag}</span>
                    </div>

                    {isEditable ? (
                      <button
                        type="button"
                        onClick={() => setEditingSlot(slot.key)}
                        className="group flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 rounded-sm border border-dashed border-white/[0.14] bg-[#0B0F17] p-3 text-center transition-colors hover:border-white/25 hover:bg-[#111622]"
                      >
                        <Plus className="h-5 w-5 text-slate-400 transition-transform group-hover:scale-105 group-hover:text-slate-200" />
                        <span className="text-xs font-medium text-slate-400 group-hover:text-slate-200">
                          {slot.emptyPrompt}
                        </span>
                      </button>
                    ) : (
                      <div className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 rounded-[2px] border border-dashed border-white/[0.12] bg-[#0B0F17] p-3 text-center">
                        {renderSlotIcon(slot.key, "h-5 w-5 text-slate-600")}
                        <span className="font-hud-mono text-[10px] uppercase tracking-wider text-slate-500">
                          Não definido
                        </span>
                      </div>
                    )}

                    <p className="mt-2 truncate text-xs font-medium text-slate-500">
                      Não definido
                    </p>
                  </div>
                );
              }

              return (
                <div key={slot.key} className="group flex min-w-0 flex-col">
                  <div
                    className={`mb-2 flex items-center gap-1.5 font-hud-mono text-[11px] font-semibold uppercase tracking-wider ${slot.tagTextClass}`}
                  >
                    {renderSlotIcon(slot.key, "h-3.5 w-3.5 shrink-0")}
                    <span className="truncate">{slot.hudTag}</span>
                  </div>

                  <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[2px] border border-white/[0.08] bg-[#0B0F17]">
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
                        alt={slot.title ?? slot.hudTag}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[#111622] text-slate-500">
                        {renderSlotIcon(slot.key, "h-6 w-6")}
                      </div>
                    )}
                  </div>

                  {isEditable ? (
                    <button
                      type="button"
                      onClick={() => setEditingSlot(slot.key)}
                      className="mt-2 truncate text-left text-xs font-semibold text-slate-100 transition-colors hover:text-white"
                    >
                      {slot.title}
                    </button>
                  ) : (
                    <p className="mt-2 truncate text-xs font-semibold text-slate-100">
                      {slot.title}
                    </p>
                  )}
                  {slot.subtitle && (
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">
                      {slot.subtitle}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {(resolvedPlatform || isOwner) && (
          <div className="border-y border-white/[0.06] py-3">
            {(() => {
              const canEdit = Boolean(isOwner && onSelectFavoritePlatform);
              const Wrapper = canEdit ? "button" : "div";
              return (
                <Wrapper
                  data-testid="favorite-platform-card"
                  {...(canEdit
                    ? {
                        type: "button" as const,
                        onClick: () => setEditingPlatform(true),
                        title: "Escolher plataforma favorita",
                      }
                    : {})}
                  className={`group flex w-full items-center justify-between gap-3 text-left transition-colors ${
                    canEdit ? "cursor-pointer hover:opacity-90" : ""
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Gamepad2 className="h-4 w-4 shrink-0 text-[#10B981]" />
                    <span className="font-hud-mono text-xs font-medium uppercase tracking-wider text-slate-400">
                      PLATAFORMA FAVORITA:
                    </span>
                    <span
                      className={`truncate text-sm font-bold ${
                        resolvedPlatform ? "text-white" : "text-slate-500"
                      }`}
                    >
                      {resolvedPlatform ?? "Não definido"}
                    </span>
                  </div>

                  {resolvedPlatform ? (
                    showCompletedPlatformCount ? (
                      <span className="font-hud-mono shrink-0 text-xs tabular-nums text-slate-400">
                        {completedOnFavoritePlatform}{" "}
                        {completedOnFavoritePlatform === 1
                          ? "jogo zerado"
                          : "jogos zerados"}
                      </span>
                    ) : null
                  ) : (
                    <span className="font-hud-mono shrink-0 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Escolher
                    </span>
                  )}
                </Wrapper>
              );
            })()}
          </div>
        )}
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

      <Dialog.Root open={editingPlatform} onOpenChange={setEditingPlatform}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm" />
          <Dialog.Content className="hud-panel hud-brackets fixed left-1/2 top-1/2 z-50 flex max-h-[85vh] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-sm bg-[#0B0F17] shadow-2xl focus:outline-none">
            <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#06070A]/90 px-5 py-3.5">
              <div>
                <p className="font-hud-mono text-[10px] uppercase tracking-widest text-[#10B981]">
                  Plataforma Favorita
                </p>
                <Dialog.Title className="text-base font-bold text-zinc-100">
                  Escolher Plataforma Favorita
                </Dialog.Title>
                <Dialog.Description className="sr-only">
                  Selecione sua plataforma favorita para exibir nos favoritos do perfil.
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Fechar seletor de plataforma"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-white/[0.08] bg-[#0D1017] text-zinc-400 hover:border-white/20 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>

            <div className="p-4">
              <div className="max-h-80 space-y-1.5 overflow-y-auto">
                {PROFILE_PLATFORMS.map((plat) => {
                  const isSelected =
                    resolvedPlatform?.toLowerCase() === plat.toLowerCase();
                  const count = countCompletedOnPlatform(shelf, plat);
                  return (
                    <button
                      key={plat}
                      type="button"
                      disabled={savingPlatform}
                      onClick={() => void handleChoosePlatform(plat)}
                      className={`flex w-full items-center justify-between gap-3 rounded-sm border px-3 py-2.5 text-left transition-colors ${
                        isSelected
                          ? "border-[#10B981]/60 bg-[#10B981]/15 text-white"
                          : "border-white/[0.06] bg-[#06070A]/75 text-zinc-200 hover:border-[#10B981]/40 hover:bg-[#10B981]/10"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Gamepad2 className="h-4 w-4 text-[#10B981]" />
                        <span className="text-xs font-semibold">{plat}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-hud-mono text-[10px] tabular-nums text-zinc-400">
                          {count} {count === 1 ? "zerado" : "zerados"}
                        </span>
                        {isSelected && <Check className="h-3.5 w-3.5 text-[#10B981]" />}
                      </div>
                    </button>
                  );
                })}
              </div>

              {resolvedPlatform && (
                <div className="mt-3 border-t border-white/[0.06] pt-2.5">
                  <button
                    type="button"
                    disabled={savingPlatform}
                    onClick={() => void handleChoosePlatform("")}
                    className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-[11px] text-rose-300 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Limpar seleção</span>
                  </button>
                </div>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
