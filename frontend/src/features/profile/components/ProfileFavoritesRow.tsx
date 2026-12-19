import { useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Gamepad2, Plus, X } from "lucide-react";
import type {
  ProfileFavoritesDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { normalizeCanonicalPlatform } from "../../../shared/constants/platforms";
import { PROFILE_PLATFORMS } from "../lib/profileOptions";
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
    normalizeCanonicalPlatform(platform) ?? platform ?? ""
  )
    .trim()
    .toLowerCase();
  if (!normalizedTarget) return 0;

  let count = 0;
  for (const entry of shelf) {
    if (entry.runs && entry.runs.length > 0) {
      for (const run of entry.runs) {
        if (run.status !== "finalizados") continue;
        const runPlat = (normalizeCanonicalPlatform(run.platform) ?? run.platform)
          .trim()
          .toLowerCase();
        if (runPlat === normalizedTarget) count += 1;
      }
    } else if (entry.status === "finalizados") {
      const rawPlat = entry.playedPlatform ?? entry.platform;
      const entryPlat = (normalizeCanonicalPlatform(rawPlat) ?? rawPlat)
        .trim()
        .toLowerCase();
      if (entryPlat === normalizedTarget) count += 1;
    }
  }
  return count;
}

interface SlotCardConfig {
  key: FavoriteSlotKind;
  hudTag: string;
  accentHex: string;
  borderClass: string;
  tagTextClass: string;
  title: string | null;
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

  const slots: SlotCardConfig[] = [
    {
      key: "favoriteGame",
      hudTag: "JOGO FAVORITO",
      accentHex: "#8B5CF6",
      borderClass: "border-[#8B5CF6]/70",
      tagTextClass: "text-[#8B5CF6]",
      title: favorites?.favoriteGame?.title ?? null,
      coverUrl: favorites?.favoriteGame?.coverUrl ?? null,
    },
    {
      key: "favoriteFranchise",
      hudTag: "FRANQUIA FAVORITA",
      accentHex: "#38BDF8",
      borderClass: "border-[#38BDF8]/70",
      tagTextClass: "text-[#38BDF8]",
      title: favorites?.favoriteFranchise?.name ?? null,
      coverUrl: favorites?.favoriteFranchise?.coverUrl ?? null,
    },
    {
      key: "guiltyPleasure",
      hudTag: "GUILTY PLEASURE",
      accentHex: "#F43F5E",
      borderClass: "border-[#F43F5E]/70",
      tagTextClass: "text-[#F43F5E]",
      title: favorites?.guiltyPleasure?.title ?? null,
      coverUrl: favorites?.guiltyPleasure?.coverUrl ?? null,
    },
  ];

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

  const visibleSlots = isOwner
    ? slots
    : slots.filter((slot) => Boolean(slot.title));

  const resolvedPlatform = favoritePlatform?.trim() || null;
  const completedOnFavoritePlatform = useMemo(
    () => countCompletedOnPlatform(shelf, resolvedPlatform),
    [shelf, resolvedPlatform]
  );

  if (visibleSlots.length === 0 && !resolvedPlatform) {
    return null;
  }

  const editingHasValue = Boolean(
    editingSlot && slots.find((s) => s.key === editingSlot)?.title
  );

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
              FAVORITOS
            </h2>
            <p className="text-xs text-slate-400">Destaques do Catálogo</p>
          </div>

          <div className="mt-3.5 grid grid-cols-3 gap-3.5">
            {visibleSlots.map((slot) => {
              const isFilled = Boolean(slot.title);

              if (!isFilled) {
                return (
                  <div key={slot.key} className="flex flex-col">
                    <button
                      type="button"
                      onClick={() => setEditingSlot(slot.key)}
                      className={`group relative flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-[#111622]/40 p-3 text-center transition-colors hover:bg-[#111622]/80 ${slot.borderClass}`}
                    >
                      <span
                        className={`font-hud-mono absolute top-2.5 left-2.5 right-2.5 truncate rounded-full bg-[#0B0F17]/85 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${slot.tagTextClass}`}
                      >
                        {slot.hudTag}
                      </span>
                      <div className="flex h-8 w-8 items-center justify-center rounded-md bg-white/[0.05] text-slate-400 transition-transform group-hover:scale-105 group-hover:text-white">
                        <Plus className="h-4 w-4" />
                      </div>
                      <span className="font-hud-mono text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                        Definir
                      </span>
                    </button>
                  </div>
                );
              }

              const isEditable = Boolean(isOwner && onUpdateShowcase);
              const CardTag = isEditable ? "button" : "div";

              return (
                <CardTag
                  key={slot.key}
                  {...(CardTag === "button"
                    ? {
                        type: "button" as const,
                        onClick: () => setEditingSlot(slot.key),
                        title: `Alterar ${slot.hudTag.toLowerCase()}`,
                      }
                    : {})}
                  className={`group flex min-w-0 flex-col text-left ${
                    isEditable ? "cursor-pointer" : ""
                  }`}
                >
                  <div
                    className={`relative aspect-[3/4] w-full overflow-hidden rounded-xl border bg-[#0B0F17] ${slot.borderClass}`}
                  >
                    {slot.coverUrl ? (
                      <img
                        src={slot.coverUrl}
                        alt={slot.title ?? slot.hudTag}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div
                        className="h-full w-full"
                        style={{
                          background: `radial-gradient(circle at 50% 30%, ${slot.accentHex}24, #0B0F17 78%)`,
                        }}
                      />
                    )}
                    <span
                      className={`font-hud-mono absolute top-2 left-2 max-w-[calc(100%-1rem)] truncate rounded-full bg-[#0B0F17]/85 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider backdrop-blur-sm ${slot.tagTextClass}`}
                    >
                      {slot.hudTag}
                    </span>
                  </div>

                  <p className="mt-2 truncate text-xs font-medium text-slate-200 group-hover:text-white">
                    {slot.title}
                  </p>
                </CardTag>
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
                    <span className="truncate text-sm font-bold text-white">
                      {resolvedPlatform ?? "Definir"}
                    </span>
                  </div>

                  {resolvedPlatform ? (
                    <span className="font-hud-mono shrink-0 text-xs tabular-nums text-slate-400">
                      {completedOnFavoritePlatform}{" "}
                      {completedOnFavoritePlatform === 1
                        ? "jogo zerado"
                        : "jogos zerados"}
                    </span>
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

            <div className="max-h-80 space-y-1.5 overflow-y-auto p-4">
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
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
