import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import { ROUTES } from "../../../app/routes/paths";
import { ApiError } from "../../../shared/api/apiClient";
import { invalidateShelfQueries } from "../../../shared/api/queryKeys";
import type {
  CatalogGameDto,
  CompleteOnboardingRequestDto,
  FavoriteFranchiseSummaryDto,
  OnboardingGameSeedDto,
} from "../../../shared/api/types";
import { filterOfficialPlatforms } from "../../../shared/constants/platforms";
import { slugifyText } from "../../../shared/lib/formatters";
import { useProfileMutations } from "../../profile/api/profileApi";
import { addGameToShelfRequest } from "../../shelf/api/shelfApi";

export const MAX_WANT_TO_PLAY_GAMES = 2;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: string | null | undefined): value is string {
  return Boolean(value && UUID_PATTERN.test(value));
}

function toOnboardingGameSeed(game: CatalogGameDto): OnboardingGameSeedDto {
  const sourcePlatforms = filterOfficialPlatforms(
    game.platforms.length > 0 ? game.platforms : game.officialPlatforms,
    { includeUniversalExecution: false }
  );

  return {
    igdbId: game.igdbId,
    title: game.title,
    slug: game.slug?.trim() || slugifyText(game.title),
    coverUrl: game.coverUrl?.trim() ? game.coverUrl : null,
    releaseYear: game.releaseYear > 0 ? game.releaseYear : null,
    firstReleaseDate: game.firstReleaseDate ?? null,
    genres: game.genres.length > 0 ? game.genres : null,
    officialPlatforms: sourcePlatforms.length > 0 ? sourcePlatforms : null,
    platforms: sourcePlatforms.length > 0 ? sourcePlatforms : null,
    franchiseSlug: game.franchiseSlug ?? null,
    franchiseName: game.franchiseName ?? null,
  };
}

export function isSameOnboardingGame(
  a: CatalogGameDto | null,
  b: CatalogGameDto
): boolean {
  if (!a) return false;
  if (a.igdbId > 0 && b.igdbId > 0) return a.igdbId === b.igdbId;
  return a.id === b.id;
}

function resolveErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError && err.message.trim().length > 0) {
    return err.message;
  }
  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message;
  }
  return fallback;
}

export function useOnboardingFlow(initialStep: 1 | 2 = 1) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { apiClient, player } = useAuth();
  const { handleCompleteOnboarding } = useProfileMutations();

  const [step, setStep] = useState<1 | 2>(initialStep);
  const [displayName, setDisplayName] = useState(player?.displayName ?? "");
  const [hasEditedDisplayName, setHasEditedDisplayName] = useState(false);
  const [ownedPlatforms, setOwnedPlatforms] = useState<string[]>([]);
  const [favoritePlatform, setFavoritePlatform] = useState<string | null>(null);
  const [bio, setBio] = useState("");
  const [favoriteGame, setFavoriteGame] = useState<CatalogGameDto | null>(null);
  const [favoriteFranchise, setFavoriteFranchise] =
    useState<FavoriteFranchiseSummaryDto | null>(null);
  const [guiltyPleasureGame, setGuiltyPleasureGame] =
    useState<CatalogGameDto | null>(null);
  const [playingNowGame, setPlayingNowGame] = useState<CatalogGameDto | null>(
    null
  );
  const [wantToPlayGames, setWantToPlayGames] = useState<CatalogGameDto[]>([]);
  const [submittingAction, setSubmittingAction] = useState<
    "skip" | "complete" | null
  >(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!hasEditedDisplayName && player?.displayName) {
      setDisplayName(player.displayName);
    }
  }, [hasEditedDisplayName, player?.displayName]);

  const isBusy = submittingAction !== null;

  const updateDisplayName = (next: string) => {
    setHasEditedDisplayName(true);
    setDisplayName(next);
  };

  const toggleOwnedPlatform = (platform: string) => {
    const isRemoving = ownedPlatforms.includes(platform);
    setOwnedPlatforms((prev) =>
      prev.includes(platform)
        ? prev.filter((item) => item !== platform)
        : [...prev, platform]
    );
    if (isRemoving && favoritePlatform === platform) {
      setFavoritePlatform(null);
    }
  };

  const toggleFavoritePlatform = (platform: string) => {
    if (!ownedPlatforms.includes(platform)) return;
    setFavoritePlatform((prev) => (prev === platform ? null : platform));
  };

  const selectPlayingNowGame = (game: CatalogGameDto | null) => {
    setPlayingNowGame(game);
    if (game) {
      setWantToPlayGames((prev) =>
        prev.filter((item) => !isSameOnboardingGame(item, game))
      );
    }
  };

  const toggleWantToPlayGame = (game: CatalogGameDto) => {
    const exists = wantToPlayGames.some((item) =>
      isSameOnboardingGame(item, game)
    );
    if (exists) {
      setWantToPlayGames((prev) =>
        prev.filter((item) => !isSameOnboardingGame(item, game))
      );
      return;
    }

    if (playingNowGame && isSameOnboardingGame(playingNowGame, game)) {
      setPlayingNowGame(null);
    }

    setWantToPlayGames((prev) => {
      if (prev.length < MAX_WANT_TO_PLAY_GAMES) {
        return [...prev, game];
      }
      return [...prev.slice(1), game];
    });
  };

  const removeWantToPlayGame = (game: CatalogGameDto) => {
    setWantToPlayGames((prev) =>
      prev.filter((item) => !isSameOnboardingGame(item, game))
    );
  };

  const goToStep = (nextStep: 1 | 2) => {
    setErrorMessage(null);
    setStep(nextStep);
  };

  const handleSkip = async () => {
    if (isBusy) return;
    setErrorMessage(null);
    setSubmittingAction("skip");

    try {
      await handleCompleteOnboarding({});
      navigate(ROUTES.HOME, { replace: true });
    } catch (err) {
      setErrorMessage(
        resolveErrorMessage(
          err,
          "Não foi possível pular a configuração inicial agora."
        )
      );
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleComplete = async () => {
    if (isBusy) return;
    setErrorMessage(null);
    setSubmittingAction("complete");

    try {
      const createdGameIdsByKey = new Map<string, string>();
      const gameKey = (game: CatalogGameDto) =>
        game.igdbId > 0 ? `igdb:${game.igdbId}` : `id:${game.id}`;
      let shelfMutated = false;

      if (playingNowGame) {
        const createdEntry = await addGameToShelfRequest(
          apiClient,
          playingNowGame,
          "jogando-agora",
          favoritePlatform ?? undefined
        );
        createdGameIdsByKey.set(gameKey(playingNowGame), createdEntry.gameId);
        shelfMutated = true;
      }

      for (const wantGame of wantToPlayGames) {
        if (playingNowGame && isSameOnboardingGame(playingNowGame, wantGame)) {
          continue;
        }
        const createdWantEntry = await addGameToShelfRequest(
          apiClient,
          wantGame,
          "quero-jogar",
          favoritePlatform ?? undefined
        );
        createdGameIdsByKey.set(gameKey(wantGame), createdWantEntry.gameId);
        shelfMutated = true;
      }

      if (shelfMutated) {
        await invalidateShelfQueries(queryClient);
      }

      const resolveSlotGameId = (
        selected: CatalogGameDto | null
      ): string | null => {
        if (!selected) return null;
        const createdId = createdGameIdsByKey.get(gameKey(selected));
        if (createdId) {
          return createdId;
        }
        return isUuid(selected.id) ? selected.id : null;
      };

      const trimmedDisplayName = displayName.trim();
      const initialDisplayName = (player?.displayName ?? "").trim();
      const shouldSendDisplayName =
        trimmedDisplayName.length > 0 &&
        trimmedDisplayName !== initialDisplayName;
      const trimmedBio = bio.trim();
      const favoriteGameId = resolveSlotGameId(favoriteGame);
      const guiltyPleasureGameId = resolveSlotGameId(guiltyPleasureGame);
      const cleanFranchiseSlug = favoriteFranchise?.slug?.trim() ?? "";
      const cleanFranchiseName = favoriteFranchise?.name?.trim() ?? "";
      const favoriteGameSeed =
        !favoriteGameId && favoriteGame && favoriteGame.igdbId > 0
          ? toOnboardingGameSeed(favoriteGame)
          : null;
      const guiltyPleasureGameSeed =
        !guiltyPleasureGameId &&
        guiltyPleasureGame &&
        guiltyPleasureGame.igdbId > 0
          ? toOnboardingGameSeed(guiltyPleasureGame)
          : null;

      const payload: CompleteOnboardingRequestDto = {
        ...(shouldSendDisplayName ? { displayName: trimmedDisplayName } : {}),
        ...(trimmedBio ? { bio: trimmedBio } : {}),
        ...(favoritePlatform ? { favoritePlatform } : {}),
        ...(ownedPlatforms.length > 0 ? { ownedPlatforms } : {}),
        ...(favoriteGameId ? { favoriteGameId } : {}),
        ...(cleanFranchiseSlug && cleanFranchiseName
          ? {
              favoriteFranchiseSlug: cleanFranchiseSlug,
              favoriteFranchiseName: cleanFranchiseName,
            }
          : {}),
        ...(guiltyPleasureGameId ? { guiltyPleasureGameId } : {}),
        ...(favoriteGameSeed ? { favoriteGame: favoriteGameSeed } : {}),
        ...(guiltyPleasureGameSeed
          ? { guiltyPleasureGame: guiltyPleasureGameSeed }
          : {}),
      };

      await handleCompleteOnboarding(payload);
      navigate(ROUTES.HOME, { replace: true });
    } catch (err) {
      setErrorMessage(
        resolveErrorMessage(
          err,
          "Não foi possível concluir sua configuração inicial agora."
        )
      );
    } finally {
      setSubmittingAction(null);
    }
  };

  return {
    step,
    goToStep,
    username: player?.username ?? "",
    avatarUrl: player?.avatarUrl ?? null,
    displayName,
    setDisplayName: updateDisplayName,
    ownedPlatforms,
    toggleOwnedPlatform,
    favoritePlatform,
    toggleFavoritePlatform,
    bio,
    setBio,
    favoriteGame,
    setFavoriteGame,
    favoriteFranchise,
    setFavoriteFranchise,
    guiltyPleasureGame,
    setGuiltyPleasureGame,
    playingNowGame,
    setPlayingNowGame: selectPlayingNowGame,
    wantToPlayGames,
    toggleWantToPlayGame,
    removeWantToPlayGame,
    submittingAction,
    isBusy,
    errorMessage,
    handleSkip,
    handleComplete,
  };
}
