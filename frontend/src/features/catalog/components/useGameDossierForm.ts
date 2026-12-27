import { useEffect, useMemo, useState } from "react";
import type {
  CatalogGameDto,
  CompletionTier,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../../shared/api/types";
import { MAX_CHECKPOINT_LENGTH } from "../../../shared/constants/shelfStatus";
import { getMinCompletionYear } from "../../../shared/lib/completionOptions";
import {
  buildQuickPlatformOptions,
  buildShelfLinkTo,
  collectRegisteredPlatforms,
  resolveDossierDurationLabels,
  type GameDossierAddPayload,
} from "../lib/dossierHelpers";

interface UseGameDossierFormParams {
  game: CatalogGameDto | null;
  shelfEntry?: ShelfEntryDto;
  onAddToShelf: (payload: GameDossierAddPayload) => Promise<void>;
  onClose: () => void;
}

export function useGameDossierForm({
  game,
  shelfEntry,
  onAddToShelf,
  onClose,
}: UseGameDossierFormParams) {
  const maxYear = new Date().getFullYear();

  // Nada vem marcado: a pessoa escolhe o estado e, fora de "Quero Jogar", a plataforma.
  const [selectedPlatform, setSelectedPlatform] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<ShelfStatusSlug | null>(null);
  const [selectedCompletionYear, setSelectedCompletionYear] = useState("");
  const [selectedCompletionTier, setSelectedCompletionTier] =
    useState<Exclude<CompletionTier, "None">>("MainStory");
  const [pauseCheckpoint, setPauseCheckpoint] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const registeredPlatforms = useMemo(
    () => collectRegisteredPlatforms(game, shelfEntry),
    [game, shelfEntry]
  );

  const hasExistingRegistration =
    registeredPlatforms.length > 0 || Boolean(shelfEntry);

  const quickPlatformOptions = useMemo(
    () => buildQuickPlatformOptions(game),
    [game]
  );

  useEffect(() => {
    setSelectedPlatform("");
    setSelectedStatus(null);
    setSelectedCompletionYear(String(maxYear));
    setSelectedCompletionTier("MainStory");
    setPauseCheckpoint("");
    setSubmitError(null);
    setIsSubmitting(false);
  }, [game, shelfEntry, maxYear]);

  const trimmedSelectedPlatform = selectedPlatform.trim();
  const needsPlatform = selectedStatus !== null && selectedStatus !== "quero-jogar";
  const isPlatformInvalid = needsPlatform && trimmedSelectedPlatform.length === 0;

  const minYear = getMinCompletionYear(game?.releaseYear, maxYear);
  const parsedYearRaw = selectedCompletionYear.trim();
  const parsedYearNum = parsedYearRaw === "" ? null : Number(parsedYearRaw);
  const isYearValid =
    parsedYearNum !== null &&
    Number.isInteger(parsedYearNum) &&
    parsedYearNum >= minYear &&
    parsedYearNum <= maxYear;

  const { mainStoryLabel, explorerLabel, completionistLabel } =
    resolveDossierDurationLabels(game);

  const shelfLinkTo = buildShelfLinkTo(game, shelfEntry);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!game || !selectedStatus) return;

    if (isPlatformInvalid) {
      setSubmitError("Informe uma plataforma válida.");
      return;
    }
    if (selectedStatus === "finalizados" && !isYearValid) {
      setSubmitError(`Informe um ano válido entre ${minYear} e ${maxYear}.`);
      return;
    }

    setSubmitError(null);
    setIsSubmitting(true);

    const completionYear =
      selectedStatus === "finalizados" &&
      parsedYearNum !== null &&
      Number.isFinite(parsedYearNum)
        ? parsedYearNum
        : null;

    const trimmedPauseNote = pauseCheckpoint.trim().slice(0, MAX_CHECKPOINT_LENGTH);
    const checkpointNote =
      selectedStatus === "pausados" && trimmedPauseNote.length > 0
        ? trimmedPauseNote
        : undefined;

    try {
      await onAddToShelf({
        gameId: game.id,
        game,
        platform: needsPlatform ? trimmedSelectedPlatform : "",
        status: selectedStatus,
        completionYear,
        completionTier:
          selectedStatus === "finalizados" ? selectedCompletionTier : "None",
        ...(checkpointNote ? { checkpointNote } : {}),
      });
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar o jogo na estante."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    maxYear,
    hasExistingRegistration,
    quickPlatformOptions,
    selectedPlatform,
    setSelectedPlatform,
    selectedStatus,
    setSelectedStatus: (status: ShelfStatusSlug) => {
      if (game?.isUnreleased && status !== "quero-jogar") return;
      setSelectedStatus(status);
      // Voltar para "Quero Jogar" descarta a plataforma escolhida.
      if (status === "quero-jogar") setSelectedPlatform("");
    },
    selectedCompletionYear,
    setSelectedCompletionYear,
    selectedCompletionTier,
    setSelectedCompletionTier,
    pauseCheckpoint,
    setPauseCheckpoint,
    isSubmitting,
    submitError,
    isPlatformInvalid,
    isYearValid,
    mainStoryLabel,
    explorerLabel,
    completionistLabel,
    shelfLinkTo,
    handleSubmit,
  };
}
