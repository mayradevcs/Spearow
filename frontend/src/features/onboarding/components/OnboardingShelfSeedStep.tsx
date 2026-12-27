import { useState } from "react";
import { ArrowLeft, Loader2, Play } from "lucide-react";
import type {
  CatalogFranchiseDto,
  CatalogGameDto,
  FavoriteFranchiseSummaryDto,
} from "../../../shared/api/types";
import {
  isSameOnboardingGame,
  MAX_WANT_TO_PLAY_GAMES,
} from "../hooks/useOnboardingFlow";
import { OnboardingCatalogSearch } from "./OnboardingCatalogSearch";
import {
  SlotCard,
  WantToPlaySlotCard,
  type OnboardingSlotKey,
} from "./OnboardingShelfSlotCards";

interface OnboardingShelfSeedStepProps {
  favoriteGame: CatalogGameDto | null;
  favoriteFranchise: FavoriteFranchiseSummaryDto | null;
  guiltyPleasureGame: CatalogGameDto | null;
  playingNowGame: CatalogGameDto | null;
  wantToPlayGames: CatalogGameDto[];
  isBusy: boolean;
  isCompleting: boolean;
  onSelectFavoriteGame: (game: CatalogGameDto | null) => void;
  onSelectFavoriteFranchise: (
    franchise: FavoriteFranchiseSummaryDto | null
  ) => void;
  onSelectGuiltyPleasureGame: (game: CatalogGameDto | null) => void;
  onSelectPlayingNowGame: (game: CatalogGameDto | null) => void;
  onToggleWantToPlayGame: (game: CatalogGameDto) => void;
  onRemoveWantToPlayGame: (game: CatalogGameDto) => void;
  onBack: () => void;
  onComplete: () => void;
}

export function OnboardingShelfSeedStep({
  favoriteGame,
  favoriteFranchise,
  guiltyPleasureGame,
  playingNowGame,
  wantToPlayGames,
  isBusy,
  isCompleting,
  onSelectFavoriteGame,
  onSelectFavoriteFranchise,
  onSelectGuiltyPleasureGame,
  onSelectPlayingNowGame,
  onToggleWantToPlayGame,
  onRemoveWantToPlayGame,
  onBack,
  onComplete,
}: OnboardingShelfSeedStepProps) {
  const [activeSlot, setActiveSlot] = useState<OnboardingSlotKey>("favorite");
  const [searchQuery, setSearchQuery] = useState("");
  const activateSlot = (nextSlot: OnboardingSlotKey) => {
    if ((nextSlot === "franchise") !== (activeSlot === "franchise")) {
      setSearchQuery("");
    }
    setActiveSlot(nextSlot);
  };

  const advanceToNextEmptySlot = (justFilled: OnboardingSlotKey) => {
    if (justFilled === "favorite" && !favoriteFranchise) {
      activateSlot("franchise");
    } else if (
      (justFilled === "favorite" || justFilled === "franchise") &&
      !guiltyPleasureGame
    ) {
      activateSlot("guilty");
    } else if (
      (justFilled === "favorite" ||
        justFilled === "franchise" ||
        justFilled === "guilty") &&
      !playingNowGame
    ) {
      activateSlot("playing");
    } else if (
      justFilled === "playing" &&
      wantToPlayGames.length < MAX_WANT_TO_PLAY_GAMES
    ) {
      activateSlot("wantToPlay");
    }
  };

  const handlePickForActiveSlot = (game: CatalogGameDto) => {
    if (activeSlot === "favorite") {
      const next = isSameOnboardingGame(favoriteGame, game) ? null : game;
      onSelectFavoriteGame(next);
      if (next) advanceToNextEmptySlot("favorite");
      return;
    }
    if (activeSlot === "guilty") {
      const next = isSameOnboardingGame(guiltyPleasureGame, game) ? null : game;
      onSelectGuiltyPleasureGame(next);
      if (next) advanceToNextEmptySlot("guilty");
      return;
    }
    if (activeSlot === "playing") {
      const next = isSameOnboardingGame(playingNowGame, game) ? null : game;
      onSelectPlayingNowGame(next);
      if (next) advanceToNextEmptySlot("playing");
      return;
    }
    onToggleWantToPlayGame(game);
  };

  const handlePickFranchise = (franchise: CatalogFranchiseDto) => {
    const isSame =
      favoriteFranchise?.slug.toLowerCase() === franchise.slug.toLowerCase();
    const next: FavoriteFranchiseSummaryDto | null = isSame
      ? null
      : {
          slug: franchise.slug,
          name: franchise.name,
          coverUrl: franchise.coverUrl ?? null,
        };
    onSelectFavoriteFranchise(next);
    if (next) {
      advanceToNextEmptySlot("franchise");
    }
  };

  return (
    <div className="mt-6 space-y-6">
      <div className="min-w-0">
        <h2 className="text-lg font-semibold text-zinc-100">
          Semente da estante
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          Clique em um dos cards abaixo para ativá-lo e depois escolha o item no
          catálogo. Tudo é opcional.
        </p>
      </div>

      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <SlotCard
            slotKey="favorite"
            title="Jogo Favorito"
            hint="Arte de fundo do banner do perfil."
            icon={
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 shrink-0 rounded-[1px] bg-[#8B5CF6]"
              />
            }
            selected={favoriteGame}
            accent="violet"
            isActive={activeSlot === "favorite"}
            disabled={isBusy}
            emptyActiveText="Escolha um jogo abaixo"
            onActivate={() => activateSlot("favorite")}
            onClear={() => onSelectFavoriteGame(null)}
          />
          <SlotCard
            slotKey="franchise"
            title="Franquia Favorita"
            hint="A saga que mais marcou sua história."
            icon={
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 shrink-0 rounded-[1px] bg-[#38BDF8]"
              />
            }
            selected={
              favoriteFranchise
                ? {
                    title: favoriteFranchise.name,
                    coverUrl: favoriteFranchise.coverUrl ?? null,
                  }
                : null
            }
            accent="cyan"
            isActive={activeSlot === "franchise"}
            disabled={isBusy}
            emptyActiveText="Escolha uma franquia abaixo"
            onActivate={() => activateSlot("franchise")}
            onClear={() => onSelectFavoriteFranchise(null)}
          />
          <SlotCard
            slotKey="guilty"
            title="Guilty Pleasure"
            hint="Aquele jogo que você sempre volta."
            icon={
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 shrink-0 rounded-[1px] bg-[#F43F5E]"
              />
            }
            selected={guiltyPleasureGame}
            accent="violet"
            isActive={activeSlot === "guilty"}
            disabled={isBusy}
            emptyActiveText="Escolha um jogo abaixo"
            onActivate={() => activateSlot("guilty")}
            onClear={() => onSelectGuiltyPleasureGame(null)}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SlotCard
            slotKey="playing"
            title="Jogando Agora"
            hint="Vai direto para sua estante ativa."
            icon={<Play className="h-3.5 w-3.5 text-[#38BDF8]" />}
            selected={playingNowGame}
            accent="cyan"
            isActive={activeSlot === "playing"}
            disabled={isBusy}
            emptyActiveText="Escolha um jogo abaixo"
            onActivate={() => activateSlot("playing")}
            onClear={() => onSelectPlayingNowGame(null)}
          />
          <WantToPlaySlotCard
            games={wantToPlayGames}
            isActive={activeSlot === "wantToPlay"}
            disabled={isBusy}
            onActivate={() => activateSlot("wantToPlay")}
            onRemove={onRemoveWantToPlayGame}
          />
        </div>
      </div>

      <OnboardingCatalogSearch
        activeSlot={activeSlot}
        isBusy={isBusy}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        favoriteGame={favoriteGame}
        favoriteFranchise={favoriteFranchise}
        guiltyPleasureGame={guiltyPleasureGame}
        playingNowGame={playingNowGame}
        wantToPlayGames={wantToPlayGames}
        onPickGame={handlePickForActiveSlot}
        onPickFranchise={handlePickFranchise}
      />

      <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] pt-5">
        <button
          type="button"
          disabled={isBusy}
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B0F17] px-4 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:border-white/20 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Voltar</span>
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={onComplete}
          className="hud-glow-violet inline-flex items-center gap-2 rounded-xl border border-[#8B5CF6]/60 bg-[#8B5CF6] px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-[#7C3AED] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isCompleting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{isCompleting ? "Salvando..." : "Concluir"}</span>
        </button>
      </div>
    </div>
  );
}
