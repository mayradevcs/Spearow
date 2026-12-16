import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertCircle,
  Building2,
  Calendar,
  Clock,
  Gamepad2,
  Layers,
  RotateCcw,
  X,
} from "lucide-react";
import type {
  CatalogGameDto,
  CompletionTier,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../../shared/api/types";
import {
  CANONICAL_PLATFORMS,
  filterCanonicalPlatforms,
} from "../../../shared/constants/platforms";
import { formatCampaignHours } from "../../../shared/lib/formatters";
import { buildCompletionYearOptions } from "../../shelf/lib/completionOptions";
import { SHELF_STATUS_LABELS } from "./CatalogGameCard";

const COMPLETION_TIER_OPTIONS: Array<{
  value: Exclude<CompletionTier, "None">;
  label: string;
}> = [
  { value: "MainStory", label: "História" },
  { value: "Explorer", label: "Explorador" },
  { value: "Platinum", label: "100%" },
];

export interface GameDossierModalProps {
  game: CatalogGameDto | null;
  shelfEntry?: ShelfEntryDto;
  onClose: () => void;
  onAddToShelf: (payload: {
    gameId: string;
    game: CatalogGameDto;
    platform: string;
    status: ShelfStatusSlug;
    completionYear?: number | null;
    completionTier?: CompletionTier;
    checkpointNote?: string | null;
  }) => Promise<void>;
  onRegisterReplay?: (payload: {
    userGameId: string;
    game: CatalogGameDto;
    platform: string;
    status: "jogando-agora" | "finalizados";
    completionTier?: CompletionTier;
    completedYear?: number | null;
  }) => Promise<void>;
  onUpdateShelfStatus?: (payload: {
    entry: ShelfEntryDto;
    status: ShelfStatusSlug;
    platform: string;
    completionYear: number | null;
    checkpointNote?: string | null;
  }) => Promise<void>;
}

export function GameDossierModal({
  game,
  shelfEntry,
  onClose,
  onAddToShelf,
  onRegisterReplay,
  onUpdateShelfStatus,
}: GameDossierModalProps) {
  const currentYear = new Date().getFullYear();
  const maxYear = currentYear + 1;
  const [selectedPlatform, setSelectedPlatform] = useState("PC");
  const [selectedStatus, setSelectedStatus] =
    useState<ShelfStatusSlug>("quero-jogar");
  const [selectedCompletionYear, setSelectedCompletionYear] = useState<string>("");
  const [selectedCompletionTier, setSelectedCompletionTier] =
    useState<Exclude<CompletionTier, "None">>("MainStory");
  const [pauseCheckpoint, setPauseCheckpoint] = useState("");
  const [isEditingExisting, setIsEditingExisting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const registeredPlatforms = useMemo(() => {
    const raw = [
      ...(game?.registeredPlatforms ?? []),
      ...(shelfEntry?.registeredPlatforms ?? []),
      ...(shelfEntry?.runs?.map((r) => r.platform) ?? []),
      ...(shelfEntry && (!shelfEntry.runs || shelfEntry.runs.length === 0)
        ? [shelfEntry.playedPlatform ?? shelfEntry.platform]
        : []),
    ];
    const seen = new Set<string>();
    const deduped: string[] = [];
    for (const item of raw) {
      const trimmed = item?.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(trimmed);
      }
    }
    return deduped;
  }, [game?.registeredPlatforms, shelfEntry]);

  const registeredNormalizedSet = useMemo(
    () => new Set(registeredPlatforms.map((p) => p.trim().toLowerCase())),
    [registeredPlatforms]
  );

  const hasExistingRegistration = registeredPlatforms.length > 0;
  const isReplayMode = hasExistingRegistration && !isEditingExisting;

  const quickPlatformOptions = useMemo(() => {
    if (!game) return [...CANONICAL_PLATFORMS];
    const official = filterCanonicalPlatforms(
      game.officialPlatforms.length > 0
        ? game.officialPlatforms
        : game.platforms,
      { includeEmulator: false }
    );
    const base =
      official.length > 0
        ? [...official, "Emulador"]
        : [...CANONICAL_PLATFORMS];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const p of base) {
      const trimmed = p.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(trimmed);
      }
    }
    return result;
  }, [game]);

  useEffect(() => {
    if (!game) return;
    const official = filterCanonicalPlatforms(
      game.officialPlatforms.length > 0
        ? game.officialPlatforms
        : game.platforms,
      { includeEmulator: false }
    );
    const platforms =
      official.length > 0
        ? [...official, "Emulador"]
        : [...CANONICAL_PLATFORMS];
    const regSet = new Set(
      [
        ...(game.registeredPlatforms ?? []),
        ...(shelfEntry?.registeredPlatforms ?? []),
        ...(shelfEntry?.runs?.map((r) => r.platform) ?? []),
        ...(shelfEntry && (!shelfEntry.runs || shelfEntry.runs.length === 0)
          ? [shelfEntry.playedPlatform ?? shelfEntry.platform]
          : []),
      ]
        .map((p) => p?.trim().toLowerCase())
        .filter((p): p is string => Boolean(p))
    );

    const existingYear =
      shelfEntry?.completionYear ??
      shelfEntry?.completion?.completionYear ??
      null;

    if (regSet.size > 0) {
      const firstAvailable =
        platforms.find((p) => !regSet.has(p.trim().toLowerCase())) ?? "";
      setSelectedPlatform(firstAvailable);
      setSelectedStatus("jogando-agora");
      setSelectedCompletionYear("");
      setSelectedCompletionTier("MainStory");
    } else {
      setSelectedPlatform(
        shelfEntry?.playedPlatform ||
          shelfEntry?.platform ||
          game.officialPlatforms[0] ||
          platforms[0] ||
          "PC"
      );
      setSelectedStatus(shelfEntry?.status ?? "quero-jogar");
      setSelectedCompletionYear(
        existingYear !== null ? String(existingYear) : ""
      );
      setSelectedCompletionTier(
        shelfEntry?.completionTier && shelfEntry.completionTier !== "None"
          ? shelfEntry.completionTier
          : "MainStory"
      );
    }

    setPauseCheckpoint(
      shelfEntry?.status === "pausados"
        ? (shelfEntry.lastCheckpointNote ?? shelfEntry.lastNote ?? "").slice(0, 140)
        : ""
    );
    setIsEditingExisting(false);
    setSubmitError(null);
    setIsSubmitting(false);
  }, [game, shelfEntry, currentYear]);

  if (!game) {
    return null;
  }

  const shelfTarget =
    shelfEntry?.status === "finalizados" ? "zerados" : shelfEntry?.status;

  const trimmedSelectedPlatform = selectedPlatform.trim();
  const isPlatformAlreadyRegistered =
    trimmedSelectedPlatform.length > 0 &&
    registeredNormalizedSet.has(trimmedSelectedPlatform.toLowerCase());
  const isPlatformBlocked =
    !isEditingExisting &&
    (trimmedSelectedPlatform.length === 0 || isPlatformAlreadyRegistered);

  const parsedYearRaw = selectedCompletionYear.trim();
  const parsedYearNum = parsedYearRaw === "" ? null : Number(parsedYearRaw);
  const isYearValid =
    parsedYearNum === null ||
    (Number.isInteger(parsedYearNum) &&
      parsedYearNum >= 1970 &&
      parsedYearNum <= maxYear);

  const hasStructuredDurations =
    game.mainStoryMinutes != null ||
    game.explorerMinutes != null ||
    game.completionistMinutes != null ||
    Boolean(game.durationSource);

  const mainStoryLabel = formatCampaignHours(game.mainStoryMinutes);
  const explorerLabel = hasStructuredDurations
    ? formatCampaignHours(game.explorerMinutes)
    : formatCampaignHours(game.timeToBeatNormallyMinutes);
  const completionistLabel = hasStructuredDurations
    ? formatCampaignHours(game.completionistMinutes)
    : formatCampaignHours(game.timeToBeatCompletelyMinutes);
  const hasAnyDuration = Boolean(
    mainStoryLabel || explorerLabel || completionistLabel
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPlatformBlocked) {
      setSubmitError(
        isPlatformAlreadyRegistered
          ? `Plataforma "${trimmedSelectedPlatform}" já registrada para este jogo.`
          : "Informe uma plataforma válida."
      );
      return;
    }
    if (selectedStatus === "finalizados" && !isYearValid) {
      setSubmitError(`Informe um ano válido entre 1970 e ${maxYear}.`);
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

    const trimmedPauseNote = pauseCheckpoint.trim().slice(0, 140);
    const checkpointNote =
      selectedStatus === "pausados" && trimmedPauseNote.length > 0
        ? trimmedPauseNote
        : undefined;

    try {
      if (isEditingExisting && shelfEntry && onUpdateShelfStatus) {
        await onUpdateShelfStatus({
          entry: shelfEntry,
          status: selectedStatus,
          platform: trimmedSelectedPlatform,
          completionYear,
          ...(checkpointNote ? { checkpointNote } : {}),
        });
      } else if (isReplayMode && onRegisterReplay) {
        const userGameId =
          game.existingUserGameId ??
          shelfEntry?.userGameId ??
          shelfEntry?.id ??
          game.id;
        await onRegisterReplay({
          userGameId,
          game,
          platform: trimmedSelectedPlatform,
          status:
            selectedStatus === "finalizados" ? "finalizados" : "jogando-agora",
          completionTier:
            selectedStatus === "finalizados" ? selectedCompletionTier : "None",
          completedYear: completionYear,
        });
      } else {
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
      }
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

  return (
    <Dialog.Root
      open={Boolean(game)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm" />
        <Dialog.Content className="hud-panel hud-brackets fixed left-1/2 top-1/2 z-50 w-[calc(100%-1.5rem)] max-w-3xl max-h-[90vh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-sm shadow-2xl focus:outline-none">
          {/* Ambient Cover Glow atrás do header */}
          <div className="relative overflow-hidden border-b border-white/[0.08] p-5 sm:p-6">
            {game.coverUrl && (
              <img
                src={game.coverUrl}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 left-0 h-72 w-full scale-125 object-cover blur-3xl opacity-20"
              />
            )}

            <div className="relative flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-hud-mono text-[10px] font-semibold uppercase tracking-widest text-[#38BDF8]">
                  [ DOSSIÊ DA CAMPANHA ]
                </p>
                <Dialog.Title className="font-pixel mt-1 text-2xl sm:text-3xl font-bold text-zinc-100 leading-tight">
                  {game.title}
                </Dialog.Title>
                <Dialog.Description className="sr-only">
                  Detalhes da campanha, plataformas de lançamento, duração média
                  para zerar e opções para adicionar à sua estante.
                </Dialog.Description>

                <div className="font-hud-mono mt-2 flex flex-wrap items-center gap-3 text-xs text-zinc-300">
                  {game.releaseYear > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#38BDF8]" />
                      <span>{game.releaseYear}</span>
                    </span>
                  )}
                  {game.developer && (
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 text-[#8B5CF6]" />
                      <span>{game.developer}</span>
                    </span>
                  )}
                </div>
              </div>

              <Dialog.Close
                aria-label="Fechar detalhes do jogo"
                className="shrink-0 rounded-sm border border-white/[0.1] bg-[#06070A]/90 p-1.5 text-zinc-400 hover:border-[#38BDF8]/50 hover:text-zinc-100 transition-colors"
              >
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>
          </div>

          {/* Corpo: Poster à esquerda + Metadados e Ação à direita */}
          <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6">
            {/* Poster vertical */}
            <div className="space-y-3">
              <div className="aspect-[3/4] w-44 md:w-full mx-auto overflow-hidden rounded-sm border border-white/10 bg-[#06070A] shadow-lg">
                {game.coverUrl ? (
                  <img
                    src={game.coverUrl}
                    alt={game.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="font-pixel flex h-full w-full items-center justify-center text-sm text-zinc-500">
                    SEM CAPA
                  </div>
                )}
              </div>

              {shelfEntry && (
                <div className="rounded-sm border border-[#8B5CF6]/45 bg-[#8B5CF6]/10 px-3 py-2 text-center">
                  <p className="font-hud-mono text-[10px] uppercase tracking-wider text-[#C084FC]">
                    Na sua estante
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-white">
                    {SHELF_STATUS_LABELS[shelfEntry.status]}
                    {shelfEntry.status === "finalizados" &&
                    (shelfEntry.completionYear ??
                      shelfEntry.completion?.completionYear)
                      ? ` em ${
                          shelfEntry.completionYear ??
                          shelfEntry.completion?.completionYear
                        }`
                      : ""}{" "}
                    • {shelfEntry.platform}
                  </p>
                </div>
              )}
            </div>

            {/* Informações completas + formulário de estante */}
            <div className="space-y-5 min-w-0">
              {/* Gêneros */}
              <div className="space-y-1.5">
                <p className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  <Layers className="h-3 w-3 text-[#38BDF8]" />
                  <span>Gêneros</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {game.genres.length > 0 ? (
                    game.genres.map((genre) => (
                      <span
                        key={genre}
                        className="font-hud-mono rounded-sm border-l-2 border-[#38BDF8] bg-[#38BDF8]/10 px-2.5 py-1 text-xs font-medium text-zinc-100"
                      >
                        {genre}
                      </span>
                    ))
                  ) : (
                    <span className="font-hud-mono text-xs text-zinc-500">
                      Gênero não informado
                    </span>
                  )}
                </div>
              </div>

              {/* Temas */}
              {game.themes.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {game.themes.map((theme) => (
                    <span
                      key={theme}
                      className="font-hud-mono rounded-sm border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-2 py-0.5 text-[11px] text-[#D8B4FE]"
                    >
                      {theme}
                    </span>
                  ))}
                </div>
              )}

              {/* Barra inline de Estimativa de Campanha */}
              <div className="space-y-1.5">
                <p className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  <Clock className="h-3 w-3 text-[#10B981]" />
                  <span>ESTIMATIVA DE CAMPANHA</span>
                </p>

                {hasAnyDuration ? (
                  <div className="font-hud-mono flex flex-wrap items-center divide-x divide-white/[0.08] rounded-sm border border-white/[0.08] bg-[#06070A]">
                    <div className="flex-1 min-w-[100px] px-3 py-2">
                      <span className="block text-[10px] uppercase text-zinc-500">
                        MAIN STORY
                      </span>
                      <span className="text-sm font-semibold text-zinc-200">
                        {mainStoryLabel ?? "—"}
                      </span>
                    </div>
                    <div className="flex-1 min-w-[100px] px-3 py-2">
                      <span className="block text-[10px] uppercase text-zinc-500">
                        EXPLORADOR
                      </span>
                      <span className="text-sm font-semibold text-[#10B981]">
                        {explorerLabel ?? "—"}
                      </span>
                    </div>
                    <div className="flex-1 min-w-[100px] px-3 py-2">
                      <span className="block text-[10px] uppercase text-zinc-500">
                        100%
                      </span>
                      <span className="text-sm font-semibold text-[#C084FC]">
                        {completionistLabel ?? "—"}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="font-hud-mono rounded-sm border border-white/[0.06] bg-[#06070A] px-3 py-2 text-xs text-zinc-500">
                    Ainda sem estimativa média de conclusão registrada.
                  </p>
                )}
              </div>

              {/* Plataformas de lançamento */}
              <div className="space-y-1.5">
                <p className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  <Gamepad2 className="h-3 w-3 text-[#38BDF8]" />
                  <span>Plataformas em que foi lançado</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {game.officialPlatforms.length > 0 ? (
                    game.officialPlatforms.map((platform) => {
                      const isPicked = !shelfEntry && selectedPlatform === platform;
                      return (
                        <button
                          key={platform}
                          type="button"
                          onClick={() => {
                            if (!shelfEntry) setSelectedPlatform(platform);
                          }}
                          className={`font-hud-mono rounded-sm border px-2 py-1 text-[11px] transition-colors ${
                            isPicked
                              ? "border-[#38BDF8]/70 bg-[#38BDF8]/20 text-white"
                              : "border-white/[0.08] bg-[#06070A] text-zinc-300 hover:border-[#38BDF8]/40"
                          }`}
                        >
                          {platform}
                        </button>
                      );
                    })
                  ) : (
                    <span className="font-hud-mono text-xs text-zinc-500">
                      Plataformas não especificadas
                    </span>
                  )}
                </div>
              </div>

              {/* Sinopse */}
              {game.summary && (
                <div className="space-y-1">
                  <p className="font-hud-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    Sobre a campanha
                  </p>
                  <p className="text-xs leading-relaxed text-zinc-300 line-clamp-4">
                    {game.summary}
                  </p>
                </div>
              )}

              {/* Formulário de Adição / Replay à Estante */}
              <form
                onSubmit={handleSubmit}
                className="pt-4 border-t border-white/[0.08] space-y-3"
              >
                {isReplayMode && (
                  <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-sm border-l-2 border-[#8B5CF6] bg-[#8B5CF6]/12 px-3 py-2 text-xs text-[#E9D5FF]"
                  >
                    <span className="font-hud-mono inline-flex items-center gap-1.5 font-semibold tracking-wider">
                      <RotateCcw className="h-3.5 w-3.5 text-[#C084FC]" />
                      <span>
                        JÁ NA ESTANTE // REGISTRADO EM:{" "}
                        {registeredPlatforms.join(", ")}
                      </span>
                    </span>
                    {shelfEntry && (
                      <div className="flex items-center gap-2">
                        {onUpdateShelfStatus && (
                          <button
                            type="button"
                            onClick={() => setIsEditingExisting(true)}
                            className="font-hud-mono rounded-sm border border-white/[0.12] bg-[#06070A] px-2 py-1 text-[10px] uppercase text-zinc-200 hover:border-[#38BDF8]/50"
                          >
                            Alterar estado
                          </button>
                        )}
                        <Link
                          to={`/estante/${shelfTarget}`}
                          onClick={onClose}
                          className="font-hud-mono rounded-sm border border-[#8B5CF6]/45 bg-[#06070A] px-2 py-1 text-[10px] uppercase text-[#D8B4FE] hover:bg-[#8B5CF6]/20"
                        >
                          Ir para estante
                        </Link>
                      </div>
                    )}
                  </div>
                )}

                {submitError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-sm border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="dossier-platform-input"
                        className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-400"
                      >
                        {selectedStatus === "finalizados"
                          ? "PLATAFORMA EM QUE ZEROU"
                          : "ONDE VAI JOGAR?"}
                      </label>
                      {isPlatformAlreadyRegistered && !isEditingExisting && (
                        <span className="font-hud-mono rounded-sm border border-rose-500/45 bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-rose-300">
                          Já registrado
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {quickPlatformOptions.map((p) => {
                        const isRegistered =
                          !isEditingExisting &&
                          registeredNormalizedSet.has(p.trim().toLowerCase());
                        const isPicked =
                          selectedPlatform.trim().toLowerCase() ===
                          p.trim().toLowerCase();
                        return (
                          <button
                            key={p}
                            type="button"
                            disabled={isRegistered}
                            onClick={() => setSelectedPlatform(p)}
                            className={`font-hud-mono inline-flex items-center gap-1 rounded-sm border px-2 py-1 text-[11px] transition-colors ${
                              isRegistered
                                ? "cursor-not-allowed border-white/[0.06] bg-[#06070A]/60 text-zinc-500 opacity-60"
                                : isPicked
                                  ? "border-[#38BDF8]/70 bg-[#38BDF8]/20 text-white"
                                  : "border-white/[0.08] bg-[#06070A] text-zinc-300 hover:border-[#38BDF8]/40"
                            }`}
                          >
                            <span>{p}</span>
                            {isRegistered && (
                              <span className="text-[9px] uppercase text-rose-300/90">
                                Já registrado
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <input
                      id="dossier-platform-input"
                      aria-label="Plataforma"
                      type="text"
                      value={selectedPlatform}
                      onChange={(e) => setSelectedPlatform(e.target.value)}
                      placeholder="Ou digite uma plataforma (ex: Steam Deck, SNES, GBA...)"
                      className={`w-full rounded-sm bg-[#06070A] border px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none ${
                        isPlatformAlreadyRegistered && !isEditingExisting
                          ? "border-rose-500/60 focus:border-rose-400"
                          : "border-white/[0.12] focus:border-[#38BDF8]"
                      }`}
                    />

                    {isPlatformAlreadyRegistered && !isEditingExisting && (
                      <p className="font-hud-mono text-[11px] text-rose-300">
                        Esta plataforma já foi registrada para este jogo. Escolha outra plataforma para registrar um replay.
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1 block">
                      <span className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-400">
                        STATUS INICIAL
                      </span>
                      <select
                        aria-label="Status inicial"
                        value={selectedStatus}
                        onChange={(e) =>
                          setSelectedStatus(e.target.value as ShelfStatusSlug)
                        }
                        className="w-full rounded-sm bg-[#06070A] border border-white/[0.12] px-3 py-2 text-xs text-zinc-100 focus:border-[#38BDF8] focus:outline-none"
                      >
                        {!isReplayMode && (
                          <option value="quero-jogar">Quero Jogar</option>
                        )}
                        <option value="jogando-agora">Jogando Agora</option>
                        {!isReplayMode && (
                          <option value="pausados">Pausado</option>
                        )}
                        <option value="finalizados">Zerado</option>
                        {!isReplayMode && (
                          <option value="abandonados">Abandonados</option>
                        )}
                      </select>
                    </label>

                    {selectedStatus === "finalizados" && (
                      <label className="space-y-1 block">
                        <span className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-400">
                          ANO QUE ZEROU
                        </span>
                        <select
                          aria-label="Ano em que zerou"
                          value={selectedCompletionYear}
                          onChange={(e) =>
                            setSelectedCompletionYear(e.target.value)
                          }
                          className="font-hud-mono tabular-nums w-full rounded-sm bg-[#06070A] border border-white/[0.12] px-3 py-2 text-xs text-zinc-100 focus:border-[#8B5CF6] focus:outline-none"
                        >
                          <option value="">Não informar ano</option>
                          {buildCompletionYearOptions(
                            game.releaseYear,
                            maxYear
                          ).map((year) => (
                            <option key={year} value={String(year)}>
                              {year}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>

                  {selectedStatus === "pausados" && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="dossier-pause-checkpoint"
                          className="font-hud-mono block text-[10px] uppercase tracking-wider text-[#FBBF24]"
                        >
                          Checkpoint de despedida (opcional)
                        </label>
                        <span className="font-hud-mono text-[10px] tabular-nums text-zinc-400">
                          {pauseCheckpoint.length}/140
                        </span>
                      </div>
                      <input
                        id="dossier-pause-checkpoint"
                        type="text"
                        maxLength={140}
                        value={pauseCheckpoint}
                        onChange={(e) =>
                          setPauseCheckpoint(e.target.value.slice(0, 140))
                        }
                        placeholder="Ex: Parei antes da dungeon de água — falta pegar a chave azul"
                        className="w-full rounded-sm border border-[#F59E0B]/35 bg-[#06070A] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>
                  )}

                  {selectedStatus === "finalizados" && (
                    <div className="space-y-1.5">
                      <span className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-400">
                        ESTILO DE CONCLUSÃO
                      </span>
                      <div
                        role="radiogroup"
                        aria-label="Estilo de conclusão"
                        className="grid grid-cols-3 gap-1.5 rounded-sm border border-white/[0.08] bg-[#06070A] p-1"
                      >
                        {COMPLETION_TIER_OPTIONS.map((tier) => {
                          const active = selectedCompletionTier === tier.value;
                          const durationLabel =
                            tier.value === "MainStory"
                              ? mainStoryLabel
                              : tier.value === "Explorer"
                                ? explorerLabel
                                : completionistLabel;
                          return (
                            <button
                              key={tier.value}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              aria-label={tier.label}
                              onClick={() => setSelectedCompletionTier(tier.value)}
                              className={`font-hud-mono flex flex-col items-center justify-center rounded-sm px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                                active
                                  ? "border border-[#8B5CF6]/60 bg-[#8B5CF6]/25 text-[#E9D5FF]"
                                  : "border border-transparent text-zinc-400 hover:text-zinc-200"
                              }`}
                            >
                              <span>{tier.label}</span>
                              {durationLabel && (
                                <span className="text-[9px] font-normal text-zinc-400 tabular-nums">
                                  ~{durationLabel}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      shelfEntry && isEditingExisting
                        ? setIsEditingExisting(false)
                        : onClose()
                    }
                    className="rounded-sm border border-white/[0.1] bg-[#06070A] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:text-white transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={
                      isSubmitting ||
                      isPlatformBlocked ||
                      (selectedStatus === "finalizados" && !isYearValid)
                    }
                    className="hud-cut-sm border border-[#10B981]/60 bg-[#10B981]/20 hover:bg-[#10B981]/30 px-5 py-2 text-xs font-semibold text-[#10B981] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting
                      ? "Salvando..."
                      : isReplayMode
                        ? "Registrar Replay"
                        : "Confirmar"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
