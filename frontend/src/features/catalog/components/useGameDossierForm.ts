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
  const currentYear = new Date().getFullYear();
  const maxYear = currentYear + 1;

  const [selectedPlatform, setSelectedPlatform] = useState("PC");
  const [selectedStatus, setSelectedStatus] =
    useState<ShelfStatusSlug>("quero-jogar");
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
    if (!game) return;

    const existingYear =
      shelfEntry?.completionYear ??
      shelfEntry?.completion?.completionYear ??
      null;

    setSelectedPlatform(
      shelfEntry?.playedPlatform ||
        shelfEntry?.platform ||
        game.officialPlatforms[0] ||
        quickPlatformOptions[0] ||
        "PC"
    );
    setSelectedStatus(
      game.isUnreleased ? "quero-jogar" : (shelfEntry?.status ?? "quero-jogar")
    );
    setSelectedCompletionYear(
      existingYear !== null ? String(existingYear) : String(currentYear)
    );
    setSelectedCompletionTier(
      shelfEntry?.completionTier && shelfEntry.completionTier !== "None"
        ? shelfEntry.completionTier
        : "MainStory"
    );
    setPauseCheckpoint(
      shelfEntry?.status === "pausados"
        ? (shelfEntry.lastCheckpointNote ?? shelfEntry.lastNote ?? "").slice(
            0,
            MAX_CHECKPOINT_LENGTH
          )
        : ""
    );
    setSubmitError(null);
    setIsSubmitting(false);
  }, [game, quickPlatformOptions, shelfEntry]);

  const trimmedSelectedPlatform = selectedPlatform.trim();
  const isPlatformInvalid = trimmedSelectedPlatform.length === 0;

  const minYear = getMinCompletionYear(game?.releaseYear, maxYear);
  const parsedYearRaw = selectedCompletionYear.trim();
  const parsedYearNum = parsedYearRaw === "" ? null : Number(parsedYearRaw);
  const isYearValid =
    parsedYearNum !== null &&
    Number.isInteger(parsedYearNum) &&
    parsedYearNum >= minYear &&
    parsedYearNum <= maxYear;

  const { mainStoryLabel, explorerLabel, completionistLabel, hasAnyDuration } =
    resolveDossierDurationLabels(game);

  const shelfLinkTo = buildShelfLinkTo(game, shelfEntry);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!game) return;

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
        platform: trimmedSelectedPlatform,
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
    registeredPlatforms,
    hasExistingRegistration,
    quickPlatformOptions,
    selectedPlatform,
    setSelectedPlatform,
    selectedStatus,
    setSelectedStatus: (status: ShelfStatusSlug) => {
      if (game?.isUnreleased && status !== "quero-jogar") {
        setSelectedStatus("quero-jogar");
        return;
      }
      setSelectedStatus(status);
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
    hasAnyDuration,
    shelfLinkTo,
    handleSubmit,
  };
}
