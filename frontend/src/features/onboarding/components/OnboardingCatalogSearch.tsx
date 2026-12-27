import type { ReactNode } from "react";
import { AlertCircle, Check, Loader2, Plus, Search } from "lucide-react";
import { useFranchiseSearch } from "../../../shared/api/useFranchiseSearch";
import type {
  CatalogFranchiseDto,
  CatalogGameDto,
  FavoriteFranchiseSummaryDto,
} from "../../../shared/api/types";
import {
  MIN_SEARCH_QUERY_LENGTH,
  SEARCH_DEBOUNCE_MS,
  useDebouncedValue,
} from "../../../shared/lib/useDebouncedValue";
import { useGameSearchQuery } from "../../games";
import { isSameOnboardingGame } from "../hooks/useOnboardingFlow";
import { CoverThumb, type OnboardingSlotKey } from "./OnboardingShelfSlotCards";

const SLOT_ACTION_LABEL: Record<OnboardingSlotKey, string> = {
  favorite: "Escolher como Jogo Favorito",
  franchise: "Escolher como Franquia Favorita",
  guilty: "Escolher como Guilty Pleasure",
  playing: "Escolher como Jogando Agora",
  wantToPlay: "Adicionar em Quero Jogar",
};

function ResultButton({
  selected,
  disabled,
  onClick,
  children,
}: {
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      onClick={onClick}
      className={`group flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
        selected
          ? "border-[#38BDF8]/60 bg-[#38BDF8]/10"
          : "border-white/8 bg-[#0B0F17]/90 hover:border-white/25 hover:bg-[#111622]"
      }`}
    >
      {children}
      <span
        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
          selected
            ? "border-[#38BDF8]/60 bg-[#38BDF8]/20 text-[#7DD3FC]"
            : "border-white/10 bg-[#111622] text-zinc-400 group-hover:border-white/25 group-hover:text-white"
        }`}
      >
        {selected ? (
          <Check className="h-4 w-4" />
        ) : (
          <Plus className="h-4 w-4" />
        )}
      </span>
    </button>
  );
}

interface OnboardingCatalogSearchProps {
  activeSlot: OnboardingSlotKey;
  isBusy: boolean;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  favoriteGame: CatalogGameDto | null;
  favoriteFranchise: FavoriteFranchiseSummaryDto | null;
  guiltyPleasureGame: CatalogGameDto | null;
  playingNowGame: CatalogGameDto | null;
  wantToPlayGames: CatalogGameDto[];
  onPickGame: (game: CatalogGameDto) => void;
  onPickFranchise: (franchise: CatalogFranchiseDto) => void;
}

export function OnboardingCatalogSearch({
  activeSlot,
  isBusy,
  searchQuery,
  onSearchQueryChange,
  favoriteGame,
  favoriteFranchise,
  guiltyPleasureGame,
  playingNowGame,
  wantToPlayGames,
  onPickGame,
  onPickFranchise,
}: OnboardingCatalogSearchProps) {
  const isFranchiseMode = activeSlot === "franchise";
  const debouncedQuery = useDebouncedValue(searchQuery, SEARCH_DEBOUNCE_MS);

  const {
    data: searchResults,
    isFetching: isSearchingGames,
    isError: isGameSearchError,
  } = useGameSearchQuery(debouncedQuery, !isFranchiseMode);

  const franchiseQuery = useFranchiseSearch(debouncedQuery, isFranchiseMode);

  const visibleGames = (searchResults ?? []).slice(0, 8);
  const visibleFranchises = (franchiseQuery.data ?? []).slice(0, 8);
  const isSearching = isFranchiseMode
    ? franchiseQuery.isFetching
    : isSearchingGames;
  const isSearchError = isFranchiseMode
    ? franchiseQuery.isError
    : isGameSearchError;

  const isSelectedInActiveSlot = (game: CatalogGameDto): boolean => {
    if (activeSlot === "favorite") {
      return isSameOnboardingGame(favoriteGame, game);
    }
    if (activeSlot === "guilty") {
      return isSameOnboardingGame(guiltyPleasureGame, game);
    }
    if (activeSlot === "playing") {
      return isSameOnboardingGame(playingNowGame, game);
    }
    return wantToPlayGames.some((item) => isSameOnboardingGame(item, game));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="onboarding-game-search"
          className="font-hud-mono text-[0.6875rem] font-medium uppercase tracking-wider text-zinc-300"
        >
          {SLOT_ACTION_LABEL[activeSlot]}
        </label>
        {!isFranchiseMode &&
          searchQuery.trim().length > 0 &&
          searchQuery.trim().length < MIN_SEARCH_QUERY_LENGTH && (
            <span className="text-[0.6875rem] text-zinc-500">
              Digite pelo menos {MIN_SEARCH_QUERY_LENGTH} letras
            </span>
          )}
      </div>

      <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 focus-within:border-[#38BDF8]/60">
        <Search className="h-4 w-4 shrink-0 text-zinc-500" />
        <input
          id="onboarding-game-search"
          type="search"
          disabled={isBusy}
          value={searchQuery}
          onChange={(e) => onSearchQueryChange(e.target.value)}
          placeholder={
            isFranchiseMode
              ? "Buscar franquia (ex.: Resident Evil, Chrono, Zelda)..."
              : "Buscar por título (ex.: Hollow Knight, Chrono Trigger)..."
          }
          className="w-full min-w-0 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
        />
        {isSearching && (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-zinc-400" />
        )}
      </div>

      {isSearchError ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-3 text-xs text-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>
            {isFranchiseMode
              ? "Não foi possível buscar franquias no momento."
              : "Não foi possível buscar jogos no momento."}
          </span>
        </div>
      ) : isSearching &&
        (isFranchiseMode
          ? visibleFranchises.length === 0
          : visibleGames.length === 0) ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-[#0B0F17] py-8 text-xs text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>
            {isFranchiseMode ? "Buscando franquias..." : "Buscando jogos..."}
          </span>
        </div>
      ) : isFranchiseMode ? (
        visibleFranchises.length === 0 ? (
          <div className="rounded-xl border border-white/[0.08] bg-[#0B0F17] px-4 py-6 text-center text-xs text-zinc-500">
            Nenhuma franquia encontrada para essa busca.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {visibleFranchises.map((franchise) => (
              <ResultButton
                key={franchise.slug}
                selected={
                  favoriteFranchise?.slug.toLowerCase() ===
                  franchise.slug.toLowerCase()
                }
                disabled={isBusy}
                onClick={() => onPickFranchise(franchise)}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <CoverThumb
                    item={{
                      title: franchise.name,
                      coverUrl: franchise.coverUrl ?? null,
                    }}
                    size="md"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate text-sm font-semibold text-zinc-100">
                      {franchise.name}
                    </p>
                    <p className="font-hud-mono truncate text-[0.6875rem] text-zinc-500">
                      {franchise.count}{" "}
                      {franchise.count === 1 ? "jogo" : "jogos"} no catálogo
                    </p>
                  </div>
                </div>
              </ResultButton>
            ))}
          </div>
        )
      ) : visibleGames.length === 0 ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#0B0F17] px-4 py-6 text-center text-xs text-zinc-500">
          Nenhum jogo encontrado para essa busca.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {visibleGames.map((game) => {
            const isFav = isSameOnboardingGame(favoriteGame, game);
            const isGuilty = isSameOnboardingGame(guiltyPleasureGame, game);
            const isPlaying = isSameOnboardingGame(playingNowGame, game);
            const isWantToPlay = wantToPlayGames.some((item) =>
              isSameOnboardingGame(item, game),
            );

            return (
              <ResultButton
                key={`${game.id}-${game.igdbId}`}
                selected={isSelectedInActiveSlot(game)}
                disabled={isBusy}
                onClick={() => onPickGame(game)}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <CoverThumb item={game} size="md" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate text-sm font-semibold text-zinc-100">
                      {game.title}
                    </p>
                    <p className="font-hud-mono truncate text-[0.6875rem] text-zinc-500">
                      {[
                        game.releaseYear > 0 ? String(game.releaseYear) : null,
                        game.officialPlatforms.slice(0, 3).join(" · ") || null,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "Catálogo"}
                    </p>

                    {(isFav || isGuilty || isPlaying || isWantToPlay) && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {isFav && (
                          <span className="font-hud-mono rounded bg-[#8B5CF6]/20 px-1.5 py-0.5 text-[0.625rem] text-violet-200">
                            Favorito
                          </span>
                        )}
                        {isGuilty && (
                          <span className="font-hud-mono rounded bg-[#8B5CF6]/20 px-1.5 py-0.5 text-[0.625rem] text-violet-200">
                            Guilty Pleasure
                          </span>
                        )}
                        {isPlaying && (
                          <span className="font-hud-mono rounded bg-[#38BDF8]/15 px-1.5 py-0.5 text-[0.625rem] text-[#7DD3FC]">
                            Jogando Agora
                          </span>
                        )}
                        {isWantToPlay && (
                          <span className="font-hud-mono rounded bg-[#10B981]/15 px-1.5 py-0.5 text-[0.625rem] text-[#6EE7B7]">
                            Quero Jogar
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </ResultButton>
            );
          })}
        </div>
      )}
    </div>
  );
}
