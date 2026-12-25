import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Loader2,
  Play,
  Plus,
  Search,
} from "lucide-react";
import { useAuth } from "../../../app/AuthContext";
import { isAbortError } from "../../../shared/api/apiClient";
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
import { useGameSearchQuery } from "../../games/api/gamesApi";
import {
  isSameOnboardingGame,
  MAX_WANT_TO_PLAY_GAMES,
} from "../hooks/useOnboardingFlow";
import {
  CoverThumb,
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

const SLOT_ACTION_LABEL: Record<OnboardingSlotKey, string> = {
  favorite: "Escolher como Jogo Favorito",
  franchise: "Escolher como Franquia Favorita",
  guilty: "Escolher como Guilty Pleasure",
  playing: "Escolher como Jogando Agora",
  wantToPlay: "Adicionar em Quero Jogar",
};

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
  const { apiClient } = useAuth();
  const [activeSlot, setActiveSlot] = useState<OnboardingSlotKey>("favorite");
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedQuery = useDebouncedValue(searchQuery, SEARCH_DEBOUNCE_MS);
  const isFranchiseMode = activeSlot === "franchise";

  const {
    data: searchResults,
    isFetching: isSearchingGames,
    isError: isGameSearchError,
  } = useGameSearchQuery(debouncedQuery, !isFranchiseMode);

  const [franchises, setFranchises] = useState<CatalogFranchiseDto[]>([]);
  const [isSearchingFranchises, setIsSearchingFranchises] = useState(false);
  const [isFranchiseSearchError, setIsFranchiseSearchError] = useState(false);

  useEffect(() => {
    if (!isFranchiseMode) {
      setIsSearchingFranchises(false);
      return;
    }

    const controller = new AbortController();
    setIsSearchingFranchises(true);
    setIsFranchiseSearchError(false);

    const trimmed = debouncedQuery.trim();
    const qs = trimmed ? `?q=${encodeURIComponent(trimmed)}` : "";

    apiClient
      .get<CatalogFranchiseDto[]>(`/api/catalog/franchises${qs}`, {
        signal: controller.signal,
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          setFranchises(Array.isArray(data) ? data : []);
          setIsFranchiseSearchError(false);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) {
          return;
        }
        setFranchises([]);
        setIsFranchiseSearchError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsSearchingFranchises(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [apiClient, debouncedQuery, isFranchiseMode]);

  const visibleGames = (searchResults ?? []).slice(0, 8);
  const visibleFranchises = franchises.slice(0, 8);
  const isSearching = isFranchiseMode ? isSearchingFranchises : isSearchingGames;
  const isSearchError = isFranchiseMode
    ? isFranchiseSearchError
    : isGameSearchError;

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

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="onboarding-game-search"
            className="font-hud-mono text-[11px] font-medium uppercase tracking-wider text-zinc-300"
          >
            {SLOT_ACTION_LABEL[activeSlot]}
          </label>
          {!isFranchiseMode &&
            searchQuery.trim().length > 0 &&
            searchQuery.trim().length < MIN_SEARCH_QUERY_LENGTH && (
              <span className="text-[11px] text-zinc-500">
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
            onChange={(e) => setSearchQuery(e.target.value)}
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
              {visibleFranchises.map((franchise) => {
                const activeSelected =
                  favoriteFranchise?.slug.toLowerCase() ===
                  franchise.slug.toLowerCase();

                return (
                  <button
                    key={franchise.slug}
                    type="button"
                    disabled={isBusy}
                    aria-pressed={activeSelected}
                    onClick={() => handlePickFranchise(franchise)}
                    className={`group flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                      activeSelected
                        ? "border-[#38BDF8]/60 bg-[#38BDF8]/10"
                        : "border-white/[0.08] bg-[#0B0F17]/90 hover:border-white/25 hover:bg-[#111622]"
                    }`}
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
                        <p className="font-hud-mono truncate text-[11px] text-zinc-500">
                          {franchise.count}{" "}
                          {franchise.count === 1 ? "jogo" : "jogos"} no catálogo
                        </p>
                      </div>
                    </div>

                    <span
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                        activeSelected
                          ? "border-[#38BDF8]/60 bg-[#38BDF8]/20 text-[#7DD3FC]"
                          : "border-white/10 bg-[#111622] text-zinc-400 group-hover:border-white/25 group-hover:text-white"
                      }`}
                    >
                      {activeSelected ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Plus className="h-4 w-4" />
                      )}
                    </span>
                  </button>
                );
              })}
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
                isSameOnboardingGame(item, game)
              );
              const activeSelected = isSelectedInActiveSlot(game);

              return (
                <button
                  key={`${game.id}-${game.igdbId}`}
                  type="button"
                  disabled={isBusy}
                  aria-pressed={activeSelected}
                  onClick={() => handlePickForActiveSlot(game)}
                  className={`group flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                    activeSelected
                      ? "border-[#38BDF8]/60 bg-[#38BDF8]/10"
                      : "border-white/[0.08] bg-[#0B0F17]/90 hover:border-white/25 hover:bg-[#111622]"
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <CoverThumb item={game} size="md" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="truncate text-sm font-semibold text-zinc-100">
                        {game.title}
                      </p>
                      <p className="font-hud-mono truncate text-[11px] text-zinc-500">
                        {[
                          game.releaseYear > 0
                            ? String(game.releaseYear)
                            : null,
                          game.officialPlatforms.slice(0, 3).join(" · ") ||
                            null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Catálogo"}
                      </p>

                      {(isFav || isGuilty || isPlaying || isWantToPlay) && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {isFav && (
                            <span className="font-hud-mono rounded bg-[#8B5CF6]/20 px-1.5 py-0.5 text-[10px] text-violet-200">
                              Favorito
                            </span>
                          )}
                          {isGuilty && (
                            <span className="font-hud-mono rounded bg-[#8B5CF6]/20 px-1.5 py-0.5 text-[10px] text-violet-200">
                              Guilty Pleasure
                            </span>
                          )}
                          {isPlaying && (
                            <span className="font-hud-mono rounded bg-[#38BDF8]/15 px-1.5 py-0.5 text-[10px] text-[#7DD3FC]">
                              Jogando Agora
                            </span>
                          )}
                          {isWantToPlay && (
                            <span className="font-hud-mono rounded bg-[#10B981]/15 px-1.5 py-0.5 text-[10px] text-[#6EE7B7]">
                              Quero Jogar
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <span
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                      activeSelected
                        ? "border-[#38BDF8]/60 bg-[#38BDF8]/20 text-[#7DD3FC]"
                        : "border-white/10 bg-[#111622] text-zinc-400 group-hover:border-white/25 group-hover:text-white"
                    }`}
                  >
                    {activeSelected ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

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
