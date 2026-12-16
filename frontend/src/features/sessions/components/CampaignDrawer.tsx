import { useContext, useEffect, useMemo, useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { QueryClientContext, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowDownUp,
  BookmarkCheck,
  Calendar,
  Check,
  Clock,
  HardDrive,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { useOptionalAuth } from "../../../app/AuthContext";
import { ApiError } from "../../../shared/api/apiClient";
import type {
  CampaignRun,
  CompletionTier,
  GameSessionItemDto,
  ShelfEntryDto,
  ShelfStatusSlug,
  UpdateSessionRequestDto,
} from "../../../shared/api/types";
import {
  CANONICAL_PLATFORMS,
  filterCanonicalPlatforms,
} from "../../../shared/constants/platforms";
import {
  abbreviatePlatform,
  formatCampaignHours,
  formatDurationCompact,
} from "../../../shared/lib/formatters";
import {
  registerReplayRequest,
  updateCampaignRunRequest,
  updateShelfStatusRequest,
} from "../../shelf/api/shelfApi";
import { buildCompletionYearOptions } from "../../shelf/lib/completionOptions";
import { SHELF_STATUS_ITEMS } from "../../shelf/components/ShelfStatusMenu";
import {
  useDeleteSessionMutation,
  useGameSessionsQuery,
  useUpdateSessionMutation,
} from "../api/sessionsApi";
import { MAX_CHECKPOINT_LENGTH } from "./LogSessionModal";

const COMPLETION_TIER_LABELS: Record<CompletionTier, string> = {
  None: "—",
  MainStory: "História",
  Explorer: "Explorador",
  Platinum: "100%",
};

const COMPLETION_TIER_CHOICES: Array<{
  value: Exclude<CompletionTier, "None">;
  label: string;
}> = [
  { value: "MainStory", label: "História" },
  { value: "Explorer", label: "Explorador" },
  { value: "Platinum", label: "100%" },
];

const MIN_DURATION_MINUTES = 15;
const MAX_DURATION_MINUTES = 1440;

const QUICK_DURATION_PRESETS = [
  { label: "30m", minutes: 30 },
  { label: "1h", minutes: 60 },
  { label: "1h30", minutes: 90 },
  { label: "2h", minutes: 120 },
];

const STATUS_BADGE: Record<
  ShelfStatusSlug,
  { label: string; className: string }
> = {
  "jogando-agora": {
    label: "Jogando",
    className: "border-[#10B981]/45 bg-[#10B981]/15 text-[#6EE7B7]",
  },
  pausados: {
    label: "Pausado",
    className: "border-[#F59E0B]/45 bg-[#F59E0B]/15 text-[#FCD34D]",
  },
  "quero-jogar": {
    label: "Quero Jogar",
    className: "border-[#38BDF8]/45 bg-[#38BDF8]/15 text-[#7DD3FC]",
  },
  finalizados: {
    label: "Zerado",
    className: "border-[#8B5CF6]/45 bg-[#8B5CF6]/18 text-[#D8B4FE]",
  },
  abandonados: {
    label: "Abandonado",
    className: "border-white/20 bg-white/[0.08] text-zinc-300",
  },
};

function extractIsoDatePart(isoOrDate: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(isoOrDate.trim());
  if (match) return match[1]!;
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 10);
}

function formatSlotDatePtBr(isoOrDate: string): string {
  const datePart = extractIsoDatePart(isoOrDate);
  if (!datePart) return isoOrDate;
  const [y, m, d] = datePart.split("-");
  return `${d}/${m}/${y}`;
}

function formatSlotNumber(num: number): string {
  return String(num).padStart(2, "0");
}

function mapLogsToSessions(entry: ShelfEntryDto): GameSessionItemDto[] {
  return [...entry.logs]
    .sort((a, b) => {
      const dateCmp = a.sessionDate.localeCompare(b.sessionDate);
      return dateCmp !== 0 ? dateCmp : a.id.localeCompare(b.id);
    })
    .map((log) => ({
      id: log.id,
      gameId: entry.gameId,
      durationMinutes: log.minutesPlayed ?? 60,
      playedAt: log.sessionDate,
      checkpointNote: log.note,
    }));
}

export interface CampaignDrawerProps {
  entry: ShelfEntryDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  onUpdateSession?: (
    sessionId: string,
    payload: UpdateSessionRequestDto
  ) => Promise<void>;
  onDeleteSession?: (sessionId: string) => Promise<void>;
  onRegisterReplay?: (
    userGameId: string,
    payload: {
      platform: string;
      status: "jogando-agora" | "finalizados";
      completionTier?: CompletionTier;
      completedYear?: number | null;
    }
  ) => Promise<CampaignRun[] | void>;
  onUpdateRun?: (
    userGameId: string,
    runId: string,
    payload: {
      status?: ShelfStatusSlug;
      completionTier?: CompletionTier;
      completedYear?: number | null;
    }
  ) => Promise<CampaignRun[] | void>;
  onChangeStatus?: (
    entry: ShelfEntryDto,
    nextStatus: ShelfStatusSlug
  ) => Promise<void> | void;
}

interface CampaignDrawerViewProps {
  entry: ShelfEntryDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  runs: CampaignRun[];
  sessions: GameSessionItemDto[];
  totalMinutes: number;
  sessionCount: number;
  lastCheckpointNote: string | null;
  isLoading: boolean;
  errorMessage: string | null;
  isMutating: boolean;
  canMutate: boolean;
  canMutateRuns: boolean;
  onSaveEdit: (
    sessionId: string,
    payload: UpdateSessionRequestDto
  ) => Promise<void>;
  onConfirmDelete: (sessionId: string) => Promise<void>;
  onRegisterReplay?: (
    userGameId: string,
    payload: {
      platform: string;
      status: "jogando-agora" | "finalizados";
      completionTier?: CompletionTier;
      completedYear?: number | null;
    }
  ) => Promise<void>;
  onUpdateRun?: (
    userGameId: string,
    runId: string,
    payload: {
      status?: ShelfStatusSlug;
      completionTier?: CompletionTier;
      completedYear?: number | null;
    }
  ) => Promise<void>;
  onChangeStatus?: (
    entry: ShelfEntryDto,
    nextStatus: ShelfStatusSlug
  ) => Promise<void> | void;
}

function CampaignDrawerView({
  entry,
  open,
  onOpenChange,
  onOpenLogSession,
  runs,
  sessions,
  totalMinutes,
  sessionCount,
  lastCheckpointNote,
  isLoading,
  errorMessage,
  isMutating,
  canMutate,
  canMutateRuns,
  onSaveEdit,
  onConfirmDelete,
  onRegisterReplay,
  onUpdateRun,
  onChangeStatus,
}: CampaignDrawerViewProps) {
  const [newestFirst, setNewestFirst] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [editMinutes, setEditMinutes] = useState<number>(60);
  const [editDate, setEditDate] = useState<string>("");
  const [editOriginalPlayedAt, setEditOriginalPlayedAt] = useState<string>("");
  const [editNote, setEditNote] = useState<string>("");
  const [editError, setEditError] = useState<string | null>(null);

  const [replayFormOpen, setReplayFormOpen] = useState(false);
  const [replayPlatform, setReplayPlatform] = useState("");
  const [replayStatus, setReplayStatus] = useState<
    "jogando-agora" | "finalizados"
  >("jogando-agora");
  const [replayYear, setReplayYear] = useState("");
  const [replayTier, setReplayTier] =
    useState<Exclude<CompletionTier, "None">>("MainStory");
  const [replayError, setReplayError] = useState<string | null>(null);
  const [isSubmittingReplay, setIsSubmittingReplay] = useState(false);

  const [editingRunId, setEditingRunId] = useState<string | null>(null);
  const [editRunStatus, setEditRunStatus] =
    useState<ShelfStatusSlug>("finalizados");
  const [editRunYear, setEditRunYear] = useState("");
  const [editRunTier, setEditRunTier] =
    useState<Exclude<CompletionTier, "None">>("MainStory");
  const [editRunError, setEditRunError] = useState<string | null>(null);
  const [isSavingRun, setIsSavingRun] = useState(false);

  const [statusPanelOpen, setStatusPanelOpen] = useState(false);
  const [isChangingStatus, setIsChangingStatus] = useState(false);
  const [statusChangeError, setStatusChangeError] = useState<string | null>(
    null
  );

  const currentYear = new Date().getFullYear();
  const maxYear = currentYear + 1;
  const yearOptions = useMemo(() => {
    const base = buildCompletionYearOptions(entry?.releaseYear, maxYear);
    const parsedEditYear = Number(editRunYear);
    if (
      editRunYear.trim() !== "" &&
      Number.isInteger(parsedEditYear) &&
      parsedEditYear >= 1970 &&
      parsedEditYear <= maxYear &&
      !base.includes(parsedEditYear)
    ) {
      return [...base, parsedEditYear].sort((a, b) => b - a);
    }
    return base;
  }, [entry?.releaseYear, maxYear, editRunYear]);

  const registeredRunPlatformsSet = useMemo(() => {
    const source =
      runs.length > 0
        ? runs.map((r) => r.platform)
        : entry
          ? [entry.playedPlatform ?? entry.platform]
          : [];
    return new Set(
      source
        .map((p) => p?.trim().toLowerCase())
        .filter((p): p is string => Boolean(p))
    );
  }, [runs, entry]);

  const gameReplayPlatforms = useMemo(() => {
    if (!entry) return [...CANONICAL_PLATFORMS];
    const rawOfficial =
      entry.officialPlatforms && entry.officialPlatforms.length > 0
        ? entry.officialPlatforms
        : (entry.platforms ?? []);
    const canonicalOfficial = filterCanonicalPlatforms(rawOfficial, {
      includeEmulator: false,
    });
    return canonicalOfficial.length > 0
      ? [...canonicalOfficial, "Emulador"]
      : [...CANONICAL_PLATFORMS];
  }, [entry]);

  useEffect(() => {
    if (!open) {
      setEditingId(null);
      setDeletingId(null);
      setEditError(null);
      setReplayFormOpen(false);
      setReplayError(null);
      setEditingRunId(null);
      setEditRunError(null);
      setStatusPanelOpen(false);
      setStatusChangeError(null);
    }
  }, [open, entry?.gameId]);

  const orderedChronological = useMemo(
    () =>
      [...sessions].sort((a, b) => {
        const cmp = a.playedAt.localeCompare(b.playedAt);
        return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
      }),
    [sessions]
  );

  const numberedSlots = useMemo(
    () =>
      orderedChronological.map((session, idx) => ({
        session,
        slotNumber: idx + 1,
        isFirst: idx === 0,
        isLast: idx === orderedChronological.length - 1,
      })),
    [orderedChronological]
  );

  const displayedSlots = useMemo(
    () => (newestFirst ? [...numberedSlots].reverse() : numberedSlots),
    [numberedSlots, newestFirst]
  );

  if (!entry) return null;

  const badge = STATUS_BADGE[entry.status];
  const isCompleted = entry.status === "finalizados";
  const canLogSession = Boolean(onOpenLogSession) && !isCompleted;
  const showChangeStatusButton =
    Boolean(onChangeStatus) && !(runs.length > 0 && canMutateRuns && onUpdateRun);
  const hasStructuredDurations =
    entry.mainStoryMinutes != null ||
    entry.explorerMinutes != null ||
    entry.completionistMinutes != null ||
    Boolean(entry.durationSource);
  const tierDurationLabels: Record<
    Exclude<CompletionTier, "None">,
    string | null
  > = {
    MainStory: formatCampaignHours(
      entry.mainStoryMinutes ??
        (!hasStructuredDurations ? entry.timeToBeatHastilyMinutes : null)
    ),
    Explorer: formatCampaignHours(
      hasStructuredDurations
        ? entry.explorerMinutes
        : entry.timeToBeatNormallyMinutes
    ),
    Platinum: formatCampaignHours(
      hasStructuredDurations
        ? entry.completionistMinutes
        : entry.timeToBeatCompletelyMinutes
    ),
  };
  const completedRunsCount = runs.filter(
    (r) => r.status === "finalizados"
  ).length;
  const firstDateLabel =
    orderedChronological.length > 0
      ? formatSlotDatePtBr(orderedChronological[0]!.playedAt)
      : null;
  const lastDateLabel =
    orderedChronological.length > 1
      ? formatSlotDatePtBr(
          orderedChronological[orderedChronological.length - 1]!.playedAt
        )
      : null;

  const startEdit = (session: GameSessionItemDto) => {
    setDeletingId(null);
    setEditingId(session.id);
    setEditMinutes(session.durationMinutes);
    setEditDate(extractIsoDatePart(session.playedAt));
    setEditOriginalPlayedAt(session.playedAt);
    setEditNote((session.checkpointNote ?? "").slice(0, MAX_CHECKPOINT_LENGTH));
    setEditError(null);
  };

  const handleEditSubmit = async (e: FormEvent, sessionId: string) => {
    e.preventDefault();
    setEditError(null);

    if (
      !Number.isFinite(editMinutes) ||
      editMinutes < MIN_DURATION_MINUTES ||
      editMinutes > MAX_DURATION_MINUTES
    ) {
      setEditError(
        `A duração deve estar entre ${MIN_DURATION_MINUTES} e ${MAX_DURATION_MINUTES} minutos.`
      );
      return;
    }

    const originalDatePart = extractIsoDatePart(editOriginalPlayedAt);
    let resolvedPlayedAt: string | undefined;
    if (editDate && editDate !== originalDatePart) {
      resolvedPlayedAt = `${editDate}T12:00:00.000Z`;
    } else if (editOriginalPlayedAt) {
      resolvedPlayedAt = editOriginalPlayedAt;
    }

    const trimmedNote = editNote.trim().slice(0, MAX_CHECKPOINT_LENGTH);

    try {
      await onSaveEdit(sessionId, {
        durationMinutes: Math.round(editMinutes),
        checkpointNote: trimmedNote.length > 0 ? trimmedNote : null,
        ...(resolvedPlayedAt ? { playedAt: resolvedPlayedAt } : {}),
      });
      setEditingId(null);
    } catch (err) {
      if (err instanceof ApiError) {
        setEditError(err.message);
      } else if (err instanceof Error) {
        setEditError(err.message);
      } else {
        setEditError("Não foi possível atualizar o save slot.");
      }
    }
  };

  const handleDelete = async (sessionId: string) => {
    setEditError(null);
    try {
      await onConfirmDelete(sessionId);
      setDeletingId(null);
    } catch (err) {
      if (err instanceof ApiError) {
        setEditError(err.message);
      } else {
        setEditError("Não foi possível apagar o save slot.");
      }
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm"
              />
            </Dialog.Overlay>

            <Dialog.Content asChild>
              <motion.aside
                data-testid="campaign-drawer"
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "spring", stiffness: 360, damping: 34 }}
                className="fixed inset-y-0 right-0 z-40 flex w-full max-w-lg flex-col border-l border-white/[0.1] bg-[#06070A] shadow-2xl focus:outline-none"
              >
                {/* Header HUD com Ambient Cover Glow */}
                <div className="relative shrink-0 overflow-hidden border-b border-white/[0.08] bg-[#0D1017] px-5 pb-4 pt-5">
                  {entry.coverUrl && (
                    <img
                      src={entry.coverUrl}
                      alt=""
                      aria-hidden="true"
                      data-testid="drawer-ambient-glow"
                      className="pointer-events-none absolute -top-12 left-0 h-56 w-full scale-125 object-cover blur-3xl opacity-20"
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#06070A]/45 via-[#0D1017]/80 to-[#0D1017]"
                  />

                  <div className="relative z-10 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-[#38BDF8]">
                        <HardDrive className="h-3.5 w-3.5" />
                        <span>[ MEMORY CARD // SAVE SLOTS ]</span>
                      </span>

                      <Dialog.Close
                        aria-label="Fechar gaveta de save slots"
                        className="rounded-sm border border-white/[0.1] bg-[#06070A]/90 p-1.5 text-zinc-400 transition-colors hover:border-[#38BDF8]/50 hover:text-zinc-100"
                      >
                        <X className="h-4 w-4" />
                      </Dialog.Close>
                    </div>

                    <div className="flex items-start gap-4">
                      <div className="aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-sm border border-white/15 bg-[#06070A] shadow-lg">
                        {entry.coverUrl ? (
                          <img
                            src={entry.coverUrl}
                            alt={entry.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="font-pixel flex h-full w-full items-center justify-center text-[10px] text-zinc-500">
                            SEM CAPA
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-2">
                        <Dialog.Title className="font-pixel line-clamp-2 text-xl font-bold leading-snug text-zinc-100">
                          {entry.title}
                        </Dialog.Title>
                        {(entry.developer || entry.genres?.[0]) && (
                          <p className="font-hud-mono truncate text-[11px] text-zinc-400">
                            {[entry.developer, entry.genres?.[0]]
                              .filter(Boolean)
                              .join(" • ")}
                          </p>
                        )}
                        <Dialog.Description className="sr-only">
                          Linha do tempo cronológica de save slots e sessões da
                          campanha.
                        </Dialog.Description>

                        <div className="font-hud-mono flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span
                            className={`rounded-sm border px-2 py-0.5 font-semibold uppercase tracking-wider ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          {completedRunsCount > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-sm border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-0.5 font-semibold tabular-nums text-[#BAE6FD]">
                              <Trophy className="h-2.5 w-2.5 text-[#38BDF8]" />
                              <span>
                                {completedRunsCount}{" "}
                                {completedRunsCount === 1
                                  ? "zerada"
                                  : "zeradas"}
                              </span>
                            </span>
                          )}
                          <span className="rounded-sm border border-white/[0.1] bg-[#06070A]/80 px-2 py-0.5 text-zinc-200">
                            {abbreviatePlatform(entry.platform)}
                          </span>
                          {entry.releaseYear > 0 && (
                            <span className="rounded-sm border border-white/[0.08] bg-[#06070A]/75 px-2 py-0.5 text-zinc-400">
                              {entry.releaseYear}
                            </span>
                          )}
                        </div>

                        <div className="font-hud-mono flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-300 tabular-nums">
                          <span className="inline-flex items-center gap-1 text-[#38BDF8]">
                            <Clock className="h-3 w-3" />
                            <span>
                              {totalMinutes > 0
                                ? formatDurationCompact(totalMinutes)
                                : "0m"}
                            </span>
                          </span>
                          <span className="text-zinc-600">•</span>
                          <span>
                            {sessionCount}{" "}
                            {sessionCount === 1 ? "slot" : "slots"}
                          </span>
                          {firstDateLabel && (
                            <>
                              <span className="text-zinc-600">•</span>
                              <span className="text-zinc-400">
                                {lastDateLabel && lastDateLabel !== firstDateLabel
                                  ? `${firstDateLabel} → ${lastDateLabel}`
                                  : firstDateLabel}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Barra de controles */}
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#06070A] px-5 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {canLogSession ? (
                      <button
                        type="button"
                        onClick={() => onOpenLogSession?.(entry)}
                        className="hud-cut-sm font-hud-mono inline-flex items-center gap-1.5 border border-[#38BDF8]/55 bg-[#38BDF8]/18 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#38BDF8]/28"
                      >
                        <Plus className="h-3.5 w-3.5 text-[#38BDF8]" />
                        <span>Novo Save Slot</span>
                      </button>
                    ) : !showChangeStatusButton && !(canMutateRuns && onRegisterReplay) ? (
                      <span className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-500">
                        Memória da campanha
                      </span>
                    ) : null}

                    {showChangeStatusButton && onChangeStatus && (
                      <button
                        type="button"
                        aria-expanded={statusPanelOpen}
                        onClick={() => {
                          setReplayFormOpen(false);
                          setStatusChangeError(null);
                          setStatusPanelOpen((prev) => !prev);
                        }}
                        className={`font-hud-mono inline-flex items-center gap-1.5 rounded-sm border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                          statusPanelOpen
                            ? "border-[#38BDF8]/65 bg-[#38BDF8]/20 text-white"
                            : "border-white/[0.14] bg-[#0D1017] text-zinc-100 hover:border-[#38BDF8]/55 hover:text-white"
                        }`}
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5 text-[#38BDF8]" />
                        <span>Alterar estado de jogo</span>
                      </button>
                    )}

                    {canMutateRuns && onRegisterReplay && (
                      <button
                        type="button"
                        onClick={() => {
                          setStatusPanelOpen(false);
                          setReplayFormOpen((prev) => {
                            const next = !prev;
                            if (next) {
                              const firstAvailable =
                                gameReplayPlatforms.find(
                                  (p) =>
                                    !registeredRunPlatformsSet.has(
                                      p.toLowerCase()
                                    )
                                ) ?? "";
                              setReplayPlatform(firstAvailable);
                              setReplayStatus("jogando-agora");
                              setReplayYear("");
                              setReplayTier("MainStory");
                              setReplayError(null);
                            }
                            return next;
                          });
                        }}
                        className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-[#8B5CF6]/50 bg-[#8B5CF6]/15 px-3 py-1.5 text-[11px] font-semibold text-[#D8B4FE] transition-colors hover:bg-[#8B5CF6]/25"
                      >
                        <RotateCcw className="h-3.5 w-3.5 text-[#C084FC]" />
                        <span>↻ Rejogar em outra plataforma</span>
                      </button>
                    )}
                  </div>

                  {numberedSlots.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setNewestFirst((prev) => !prev)}
                      className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-white/[0.1] bg-[#0D1017] px-2.5 py-1.5 text-[11px] text-zinc-300 transition-colors hover:border-[#38BDF8]/45 hover:text-white"
                    >
                      <ArrowDownUp className="h-3 w-3 text-[#8B5CF6]" />
                      <span>
                        {newestFirst
                          ? "Mais recentes primeiro"
                          : "Dia 1 → Atual"}
                      </span>
                    </button>
                  )}
                </div>

                {/* Painel inline de Alterar estado de jogo */}
                {showChangeStatusButton && statusPanelOpen && onChangeStatus && (
                  <section
                    data-testid="drawer-status-panel"
                    aria-label="Alterar estado de jogo"
                    className="shrink-0 space-y-3 border-b border-white/[0.08] bg-[#0D1017] px-5 py-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-hud-mono text-[10px] font-semibold uppercase tracking-wider text-[#38BDF8]">
                        ALTERAR ESTADO DE JOGO
                      </span>
                      <button
                        type="button"
                        onClick={() => setStatusPanelOpen(false)}
                        className="font-hud-mono text-[10px] uppercase text-zinc-400 hover:text-zinc-200"
                      >
                        Fechar
                      </button>
                    </div>

                    {isCompleted && (
                      <p className="rounded-sm border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-2.5 py-1.5 text-[11px] leading-relaxed text-[#E9D5FF]">
                        Alterar o estado muda a run atual. Para rejogar mantendo
                        esta zerada no histórico, use{" "}
                        <strong>Rejogar em outra plataforma</strong>.
                      </p>
                    )}

                    {statusChangeError && (
                      <p
                        role="alert"
                        className="font-hud-mono rounded-sm border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200"
                      >
                        {statusChangeError}
                      </p>
                    )}

                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {SHELF_STATUS_ITEMS.map((item) => {
                        const Icon = item.icon;
                        const isCurrent = item.slug === entry.status;
                        const description =
                          isCurrent && item.slug === "finalizados"
                            ? "Editar ano e plataforma"
                            : item.description;

                        return (
                          <button
                            key={item.slug}
                            type="button"
                            disabled={
                              isChangingStatus ||
                              (isCurrent &&
                                item.slug !== "finalizados" &&
                                item.slug !== "pausados")
                            }
                            onClick={async () => {
                              setStatusChangeError(null);
                              setIsChangingStatus(true);
                              try {
                                await onChangeStatus(entry, item.slug);
                                setStatusPanelOpen(false);
                              } catch (err) {
                                setStatusChangeError(
                                  err instanceof Error
                                    ? err.message
                                    : "Não foi possível alterar o estado do jogo."
                                );
                              } finally {
                                setIsChangingStatus(false);
                              }
                            }}
                            className={`flex items-center gap-2.5 rounded-sm border px-2.5 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                              isCurrent
                                ? item.activeOptionClass
                                : "border-white/[0.08] bg-[#06070A] text-zinc-200 hover:border-white/25 hover:text-white"
                            }`}
                          >
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border ${item.iconWrapClass}`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-semibold leading-tight">
                                {item.label}
                              </span>
                              <span className="block truncate text-[10px] text-zinc-400">
                                {description}
                              </span>
                            </span>
                            {isCurrent && (
                              <Check
                                aria-hidden="true"
                                className="h-3.5 w-3.5 shrink-0 text-white"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Formulário inline de Replay */}
                {replayFormOpen && canMutateRuns && onRegisterReplay && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const cleanPlatform = replayPlatform.trim();
                      if (!cleanPlatform) {
                        setReplayError("Informe uma plataforma para o replay.");
                        return;
                      }
                      if (
                        !gameReplayPlatforms.some(
                          (p) => p.toLowerCase() === cleanPlatform.toLowerCase()
                        )
                      ) {
                        setReplayError(
                          `Plataforma "${cleanPlatform}" não está disponível para este jogo.`
                        );
                        return;
                      }
                      if (
                        registeredRunPlatformsSet.has(
                          cleanPlatform.toLowerCase()
                        )
                      ) {
                        setReplayError(
                          `Plataforma "${cleanPlatform}" já registrada neste jogo.`
                        );
                        return;
                      }
                      const parsedYear =
                        replayYear.trim() === "" ? null : Number(replayYear);
                      if (
                        replayStatus === "finalizados" &&
                        parsedYear !== null &&
                        (!Number.isInteger(parsedYear) ||
                          parsedYear < 1970 ||
                          parsedYear > maxYear)
                      ) {
                        setReplayError(
                          `Informe um ano válido entre 1970 e ${maxYear}.`
                        );
                        return;
                      }
                      setReplayError(null);
                      setIsSubmittingReplay(true);
                      try {
                        const targetId = entry.userGameId ?? entry.id;
                        await onRegisterReplay(targetId, {
                          platform: cleanPlatform,
                          status: replayStatus,
                          completionTier:
                            replayStatus === "finalizados"
                              ? replayTier
                              : "None",
                          completedYear:
                            replayStatus === "finalizados" ? parsedYear : null,
                        });
                        setReplayFormOpen(false);
                      } catch (err) {
                        setReplayError(
                          err instanceof Error
                            ? err.message
                            : "Não foi possível registrar o replay."
                        );
                      } finally {
                        setIsSubmittingReplay(false);
                      }
                    }}
                    className="shrink-0 space-y-3 border-b border-white/[0.08] bg-[#0D1017] px-5 py-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-hud-mono text-[10px] font-semibold uppercase tracking-wider text-[#C084FC]">
                        NOVO REPLAY // OUTRA PLATAFORMA
                      </span>
                      <button
                        type="button"
                        onClick={() => setReplayFormOpen(false)}
                        className="font-hud-mono text-[10px] uppercase text-zinc-400 hover:text-zinc-200"
                      >
                        Fechar
                      </button>
                    </div>

                    {replayError && (
                      <p
                        role="alert"
                        className="font-hud-mono rounded-sm border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200"
                      >
                        {replayError}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {gameReplayPlatforms.map((plat) => {
                        const isBlocked = registeredRunPlatformsSet.has(
                          plat.toLowerCase()
                        );
                        const isSelected =
                          replayPlatform.trim().toLowerCase() ===
                          plat.toLowerCase();
                        return (
                          <button
                            key={plat}
                            type="button"
                            disabled={isBlocked}
                            onClick={() => setReplayPlatform(plat)}
                            className={`font-hud-mono inline-flex items-center gap-1 rounded-sm border px-2 py-1 text-[10px] transition-colors ${
                              isBlocked
                                ? "cursor-not-allowed border-white/[0.06] bg-[#06070A] text-zinc-500 opacity-55"
                                : isSelected
                                  ? "border-[#38BDF8]/70 bg-[#38BDF8]/20 text-white"
                                  : "border-white/[0.1] bg-[#06070A] text-zinc-300 hover:border-[#38BDF8]/40"
                            }`}
                          >
                            <span>{plat}</span>
                            {isBlocked && (
                              <span className="text-[9px] text-rose-300">
                                Já registrado
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <select
                        aria-label="Plataforma do replay"
                        value={replayPlatform}
                        onChange={(e) => setReplayPlatform(e.target.value)}
                        className="rounded-sm border border-white/[0.12] bg-[#06070A] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-[#38BDF8] focus:outline-none"
                      >
                        <option value="" disabled>
                          Selecione uma plataforma disponível
                        </option>
                        {gameReplayPlatforms.map((plat) => {
                          const isBlocked = registeredRunPlatformsSet.has(
                            plat.toLowerCase()
                          );
                          return (
                            <option
                              key={plat}
                              value={plat}
                              disabled={isBlocked}
                            >
                              {isBlocked ? `${plat} (Já registrado)` : plat}
                            </option>
                          );
                        })}
                      </select>
                      <select
                        aria-label="Status do replay"
                        value={replayStatus}
                        onChange={(e) =>
                          setReplayStatus(
                            e.target.value as "jogando-agora" | "finalizados"
                          )
                        }
                        className="rounded-sm border border-white/[0.12] bg-[#06070A] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-[#38BDF8] focus:outline-none"
                      >
                        <option value="jogando-agora">Jogando</option>
                        <option value="finalizados">Zerado</option>
                      </select>
                    </div>

                    {replayStatus === "finalizados" && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <select
                          aria-label="Ano do replay"
                          value={replayYear}
                          onChange={(e) => setReplayYear(e.target.value)}
                          className="font-hud-mono tabular-nums rounded-sm border border-white/[0.12] bg-[#06070A] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-[#8B5CF6] focus:outline-none"
                        >
                          <option value="">Ano (opcional)</option>
                          {yearOptions.map((year) => (
                            <option key={year} value={String(year)}>
                              {year}
                            </option>
                          ))}
                        </select>
                        <div className="grid grid-cols-3 gap-1 rounded-sm border border-white/[0.08] bg-[#06070A] p-0.5">
                          {COMPLETION_TIER_CHOICES.map((tier) => {
                            const durationLabel = tierDurationLabels[tier.value];
                            return (
                              <button
                                key={tier.value}
                                type="button"
                                aria-label={tier.label}
                                onClick={() => setReplayTier(tier.value)}
                                className={`font-hud-mono flex flex-col items-center justify-center rounded-sm px-2 py-1 text-[10px] font-semibold transition-colors ${
                                  replayTier === tier.value
                                    ? "bg-[#8B5CF6]/25 text-[#E9D5FF]"
                                    : "text-zinc-400 hover:text-zinc-200"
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

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setReplayFormOpen(false)}
                        className="rounded-sm border border-white/[0.1] bg-[#06070A] px-3 py-1 text-[11px] text-zinc-300"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={
                          isSubmittingReplay ||
                          !replayPlatform.trim() ||
                          registeredRunPlatformsSet.has(
                            replayPlatform.trim().toLowerCase()
                          )
                        }
                        className="hud-cut-sm border border-[#10B981]/60 bg-[#10B981]/20 px-3.5 py-1 text-[11px] font-semibold text-[#10B981] hover:bg-[#10B981]/30 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isSubmittingReplay ? "Salvando..." : "Salvar Replay"}
                      </button>
                    </div>
                  </form>
                )}

                {/* Corpo rolável com histórico de campanhas e linha do tempo de Save Slots */}
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
                  {runs.length > 0 && (
                    <section
                      aria-label="Histórico de campanhas"
                      className="space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-hud-mono text-[10px] font-semibold uppercase tracking-widest text-[#8B5CF6]">
                          HISTÓRICO DE CAMPANHAS // SAVE CYCLES
                        </h4>
                        <span className="font-hud-mono text-[10px] tabular-nums text-zinc-500">
                          {completedRunsCount > 0
                            ? `${completedRunsCount} ${completedRunsCount === 1 ? "zerada" : "zeradas"} • `
                            : ""}
                          {runs.length}{" "}
                          {runs.length === 1 ? "ciclo" : "ciclos"}
                        </span>
                      </div>

                      <div className="space-y-2">
                        {runs.map((run, idx) => {
                          const isEditingThisRun = editingRunId === run.id;
                          const tierLabel =
                            run.completionTier !== "None"
                              ? COMPLETION_TIER_LABELS[run.completionTier]
                              : null;
                          const statusLabel = STATUS_BADGE[run.status].label;

                          return (
                            <div
                              key={run.id}
                              data-testid={`campaign-run-${run.id}`}
                              className="rounded-sm border border-white/[0.08] bg-[#06070A]/85 px-3 py-2.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="font-hud-mono flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-200">
                                  <span className="font-semibold text-[#38BDF8]">
                                    RUN #{idx + 1}
                                  </span>
                                  <span className="text-zinc-600">•</span>
                                  <span className="font-semibold text-white">
                                    {run.platform}
                                  </span>
                                  {run.completedYear ? (
                                    <>
                                      <span className="text-zinc-600">•</span>
                                      <span className="tabular-nums text-zinc-300">
                                        {run.completedYear}
                                      </span>
                                    </>
                                  ) : null}
                                  <span className="text-zinc-600">•</span>
                                  <span className="text-zinc-300">
                                    {run.status === "finalizados" && tierLabel
                                      ? tierLabel
                                      : statusLabel}
                                  </span>
                                  {run.isReplay && (
                                    <span className="rounded-sm border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[#D8B4FE]">
                                      [REPLAY]
                                    </span>
                                  )}
                                  {(run.totalMinutes ?? 0) > 0 && (
                                    <span className="inline-flex items-center gap-1 text-[10px] tabular-nums text-zinc-300">
                                      <Clock className="h-2.5 w-2.5 text-[#38BDF8]" />
                                      <span>
                                        {formatDurationCompact(
                                          run.totalMinutes!
                                        )}
                                      </span>
                                    </span>
                                  )}
                                </div>

                                {canMutateRuns && onUpdateRun && !isEditingThisRun && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingRunId(run.id);
                                      setEditRunStatus(run.status);
                                      setEditRunYear(
                                        run.completedYear
                                          ? String(run.completedYear)
                                          : ""
                                      );
                                      setEditRunTier(
                                        run.completionTier !== "None"
                                          ? run.completionTier
                                          : "MainStory"
                                      );
                                      setEditRunError(null);
                                    }}
                                    aria-label={`Editar run ${idx + 1}`}
                                    className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-white/[0.1] bg-[#0D1017] px-2 py-1 text-[10px] text-zinc-300 hover:border-[#38BDF8]/50 hover:text-white"
                                  >
                                    <Pencil className="h-2.5 w-2.5" />
                                    <span>Editar</span>
                                  </button>
                                )}
                              </div>

                              {isEditingThisRun && onUpdateRun && (
                                <form
                                  onSubmit={async (e) => {
                                    e.preventDefault();
                                    const parsed =
                                      editRunYear.trim() === ""
                                        ? null
                                        : Number(editRunYear);
                                    if (
                                      editRunStatus === "finalizados" &&
                                      parsed !== null &&
                                      (!Number.isInteger(parsed) ||
                                        parsed < 1970 ||
                                        parsed > maxYear)
                                    ) {
                                      setEditRunError(
                                        `Informe um ano entre 1970 e ${maxYear}.`
                                      );
                                      return;
                                    }
                                    setEditRunError(null);
                                    setIsSavingRun(true);
                                    try {
                                      const targetId =
                                        entry.userGameId ?? entry.id;
                                      await onUpdateRun(targetId, run.id, {
                                        status: editRunStatus,
                                        completedYear:
                                          editRunStatus === "finalizados"
                                            ? parsed
                                            : null,
                                        completionTier:
                                          editRunStatus === "finalizados"
                                            ? editRunTier
                                            : "None",
                                      });
                                      setEditingRunId(null);
                                    } catch (err) {
                                      setEditRunError(
                                        err instanceof Error
                                          ? err.message
                                          : "Não foi possível atualizar esta run."
                                      );
                                    } finally {
                                      setIsSavingRun(false);
                                    }
                                  }}
                                  className="mt-2.5 space-y-2 border-t border-white/[0.08] pt-2.5"
                                >
                                  {editRunError && (
                                    <p
                                      role="alert"
                                      className="font-hud-mono text-[10px] text-rose-300"
                                    >
                                      {editRunError}
                                    </p>
                                  )}
                                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                    <select
                                      aria-label="Status da run"
                                      value={editRunStatus}
                                      onChange={(e) =>
                                        setEditRunStatus(
                                          e.target.value as ShelfStatusSlug
                                        )
                                      }
                                      className="rounded-sm border border-white/[0.12] bg-[#0D1017] px-2 py-1 text-[11px] text-zinc-100 focus:border-[#38BDF8] focus:outline-none"
                                    >
                                      <option value="quero-jogar">
                                        Quero Jogar
                                      </option>
                                      <option value="jogando-agora">
                                        Jogando
                                      </option>
                                      <option value="pausados">Pausado</option>
                                      <option value="finalizados">Zerado</option>
                                      <option value="abandonados">
                                        Abandonado
                                      </option>
                                    </select>

                                    {editRunStatus === "finalizados" && (
                                      <select
                                        aria-label="Ano que zerou na run"
                                        value={editRunYear}
                                        onChange={(e) =>
                                          setEditRunYear(e.target.value)
                                        }
                                        className="font-hud-mono tabular-nums rounded-sm border border-white/[0.12] bg-[#0D1017] px-2 py-1 text-[11px] text-zinc-100 focus:border-[#8B5CF6] focus:outline-none"
                                      >
                                        <option value="">Ano (opcional)</option>
                                        {yearOptions.map((year) => (
                                          <option key={year} value={String(year)}>
                                            {year}
                                          </option>
                                        ))}
                                      </select>
                                    )}
                                  </div>

                                  {editRunStatus === "finalizados" && (
                                    <div className="grid grid-cols-3 gap-1 rounded-sm border border-white/[0.08] bg-[#0D1017] p-0.5">
                                      {COMPLETION_TIER_CHOICES.map((tier) => {
                                        const durationLabel =
                                          tierDurationLabels[tier.value];
                                        return (
                                          <button
                                            key={tier.value}
                                            type="button"
                                            aria-label={tier.label}
                                            onClick={() =>
                                              setEditRunTier(tier.value)
                                            }
                                            className={`font-hud-mono flex flex-col items-center justify-center rounded-sm px-2 py-1 text-[10px] font-semibold transition-colors ${
                                              editRunTier === tier.value
                                                ? "bg-[#8B5CF6]/25 text-[#E9D5FF]"
                                                : "text-zinc-400 hover:text-zinc-200"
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
                                  )}

                                  <div className="flex justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setEditingRunId(null)}
                                      className="rounded-sm border border-white/[0.1] px-2.5 py-1 text-[10px] text-zinc-300"
                                    >
                                      Cancelar
                                    </button>
                                    <button
                                      type="submit"
                                      disabled={isSavingRun}
                                      className="rounded-sm border border-[#10B981]/60 bg-[#10B981]/20 px-2.5 py-1 text-[10px] font-semibold text-[#10B981] hover:bg-[#10B981]/30 disabled:opacity-50"
                                    >
                                      {isSavingRun ? "Salvando..." : "Salvar"}
                                    </button>
                                  </div>
                                </form>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}
                  {errorMessage && (
                    <p
                      role="alert"
                      className="mb-4 rounded-sm border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
                    >
                      {errorMessage}
                    </p>
                  )}

                  {isLoading ? (
                    <div
                      data-testid="drawer-loading"
                      className="space-y-3"
                      aria-busy="true"
                    >
                      {[0, 1, 2].map((idx) => (
                        <div
                          key={idx}
                          className="hud-panel h-24 animate-pulse rounded-sm border border-white/[0.06] bg-[#0D1017]/80"
                        />
                      ))}
                    </div>
                  ) : displayedSlots.length === 0 ? (
                    <div className="hud-panel hud-brackets space-y-4 rounded-sm p-6 text-center">
                      {isCompleted ? (
                        <Trophy className="mx-auto h-7 w-7 text-[#C084FC]" />
                      ) : (
                        <HardDrive className="mx-auto h-7 w-7 text-zinc-500" />
                      )}
                      <div className="space-y-1">
                        <p className="font-hud-mono text-xs font-semibold uppercase tracking-widest text-[#38BDF8]">
                          {isCompleted
                            ? "CAMPANHA CONCLUÍDA // 0 SAVE SLOTS"
                            : "MEMORY CARD VAZIO // 0 BLOCOS"}
                        </p>
                        <p className="text-xs leading-relaxed text-zinc-400">
                          {isCompleted
                            ? "Este jogo foi marcado como zerado sem sessões registradas. Para registrar novas sessões, inicie um replay ou altere o estado de jogo."
                            : "Nenhuma sessão registrada para este jogo ainda. Grave seu primeiro save slot para acompanhar a evolução da campanha."}
                        </p>
                      </div>

                      {lastCheckpointNote && (
                        <div className="rounded-sm border border-[#F59E0B]/30 bg-[#F59E0B]/[0.07] px-3 py-2 text-left">
                          <p className="font-hud-mono text-[10px] uppercase tracking-wider text-[#FBBF24]">
                            Checkpoint salvo na estante
                          </p>
                          <p className="mt-1 text-xs text-[#FDE68A]">
                            “{lastCheckpointNote}”
                          </p>
                        </div>
                      )}

                      {canLogSession && (
                        <button
                          type="button"
                          onClick={() => onOpenLogSession?.(entry)}
                          className="hud-cut-sm inline-flex items-center gap-1.5 border border-[#38BDF8]/55 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#38BDF8]/30"
                        >
                          <Play className="h-3.5 w-3.5 fill-current text-[#38BDF8]" />
                          <span>Gravar primeiro save slot</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <ul className="relative space-y-3.5 pl-6 before:absolute before:left-2 before:top-3 before:bottom-3 before:w-px before:bg-gradient-to-b before:from-[#38BDF8]/55 before:via-[#8B5CF6]/45 before:to-transparent">
                      {displayedSlots.map(
                        ({ session, slotNumber, isFirst, isLast }) => {
                          const isEditing = editingId === session.id;
                          const isDeleting = deletingId === session.id;

                          return (
                            <li
                              key={session.id}
                              data-testid={`save-slot-${session.id}`}
                              className="relative"
                            >
                              <span
                                aria-hidden="true"
                                className={`absolute -left-[21px] top-4 h-2.5 w-2.5 rounded-[2px] border bg-[#06070A] ${
                                  isLast
                                    ? "border-[#8B5CF6] hud-glow-violet"
                                    : "border-[#38BDF8]"
                                }`}
                              />

                              <article className="hud-panel rounded-sm border border-white/[0.08] bg-[#0D1017] p-3.5 transition-colors hover:border-[#38BDF8]/35">
                                {/* Cabeçalho do Save Slot */}
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="font-hud-mono flex flex-wrap items-center gap-1.5 text-[11px]">
                                    <span className="rounded-sm border border-[#38BDF8]/40 bg-[#38BDF8]/12 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#7DD3FC]">
                                      SLOT #{formatSlotNumber(slotNumber)}
                                    </span>

                                    {isFirst && numberedSlots.length >= 2 && (
                                      <span className="rounded-sm border border-[#10B981]/35 bg-[#10B981]/12 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#6EE7B7]">
                                        DIA 1
                                      </span>
                                    )}

                                    {isLast && (
                                      <span className="rounded-sm border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#D8B4FE]">
                                        {entry.status === "finalizados"
                                          ? "FINAL"
                                          : "ÚLTIMO SAVE"}
                                      </span>
                                    )}

                                    <span className="inline-flex items-center gap-1 text-zinc-400">
                                      <Calendar className="h-3 w-3 text-zinc-500" />
                                      <span>
                                        {formatSlotDatePtBr(session.playedAt)}
                                      </span>
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <span className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-white/[0.1] bg-[#06070A] px-2 py-0.5 text-[11px] font-semibold text-zinc-100 tabular-nums">
                                      <Clock className="h-3 w-3 text-[#38BDF8]" />
                                      {formatDurationCompact(
                                        session.durationMinutes
                                      )}
                                    </span>

                                    {canMutate && !isEditing && !isDeleting && (
                                      <>
                                        <button
                                          type="button"
                                          aria-label={`Editar save slot ${slotNumber}`}
                                          title="Editar sessão"
                                          onClick={() => startEdit(session)}
                                          className="rounded-sm border border-white/[0.08] bg-[#06070A] p-1.5 text-zinc-400 transition-colors hover:border-[#38BDF8]/50 hover:text-[#38BDF8]"
                                        >
                                          <Pencil className="h-3 w-3" />
                                        </button>
                                        <button
                                          type="button"
                                          aria-label={`Apagar save slot ${slotNumber}`}
                                          title="Apagar sessão"
                                          onClick={() => {
                                            setEditingId(null);
                                            setDeletingId(session.id);
                                          }}
                                          className="rounded-sm border border-white/[0.08] bg-[#06070A] p-1.5 text-zinc-400 transition-colors hover:border-rose-500/50 hover:text-rose-300"
                                        >
                                          <Trash2 className="h-3 w-3" />
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </div>

                                {/* Corpo: visualização, edição inline ou confirmação de exclusão */}
                                {isEditing ? (
                                  <form
                                    onSubmit={(e) =>
                                      void handleEditSubmit(e, session.id)
                                    }
                                    className="mt-3 space-y-3 border-t border-white/[0.08] pt-3"
                                  >
                                    <div className="space-y-1.5">
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
                                          Duração (min)
                                        </span>
                                        <div className="flex flex-wrap items-center gap-1">
                                          {QUICK_DURATION_PRESETS.map(
                                            (preset) => (
                                              <button
                                                key={preset.minutes}
                                                type="button"
                                                disabled={isMutating}
                                                onClick={() =>
                                                  setEditMinutes(preset.minutes)
                                                }
                                                className={`font-hud-mono rounded-sm border px-1.5 py-0.5 text-[10px] transition-colors ${
                                                  editMinutes === preset.minutes
                                                    ? "border-[#38BDF8]/65 bg-[#38BDF8]/20 text-white"
                                                    : "border-white/[0.08] bg-[#06070A] text-zinc-400 hover:text-zinc-200"
                                                }`}
                                              >
                                                {preset.label}
                                              </button>
                                            )
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          disabled={isMutating}
                                          onClick={() =>
                                            setEditMinutes((prev) =>
                                              Math.max(
                                                MIN_DURATION_MINUTES,
                                                prev - 15
                                              )
                                            )
                                          }
                                          className="font-hud-mono rounded-sm border border-white/[0.1] bg-[#06070A] px-2 py-1.5 text-xs text-zinc-300 hover:border-[#38BDF8]/45"
                                        >
                                          -15m
                                        </button>
                                        <input
                                          type="number"
                                          aria-label="Duração em minutos"
                                          min={MIN_DURATION_MINUTES}
                                          max={MAX_DURATION_MINUTES}
                                          value={editMinutes}
                                          disabled={isMutating}
                                          onChange={(e) =>
                                            setEditMinutes(
                                              Number(e.target.value)
                                            )
                                          }
                                          className="font-hud-mono w-24 rounded-sm border border-white/[0.1] bg-[#06070A] px-2.5 py-1.5 text-center text-xs text-zinc-100 focus:border-[#38BDF8] focus:outline-none"
                                        />
                                        <button
                                          type="button"
                                          disabled={isMutating}
                                          onClick={() =>
                                            setEditMinutes((prev) =>
                                              Math.min(
                                                MAX_DURATION_MINUTES,
                                                prev + 15
                                              )
                                            )
                                          }
                                          className="font-hud-mono rounded-sm border border-white/[0.1] bg-[#06070A] px-2 py-1.5 text-xs text-zinc-300 hover:border-[#38BDF8]/45"
                                        >
                                          +15m
                                        </button>

                                        <input
                                          type="date"
                                          aria-label="Data da sessão"
                                          value={editDate}
                                          disabled={isMutating}
                                          onChange={(e) =>
                                            setEditDate(e.target.value)
                                          }
                                          className="font-hud-mono ml-auto rounded-sm border border-white/[0.1] bg-[#06070A] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-[#38BDF8] focus:outline-none"
                                        />
                                      </div>
                                    </div>

                                    <div className="space-y-1">
                                      <div className="flex items-center justify-between text-[11px]">
                                        <label
                                          htmlFor={`edit-note-${session.id}`}
                                          className="font-hud-mono uppercase tracking-wider text-zinc-400"
                                        >
                                          Checkpoint
                                        </label>
                                        <span
                                          data-testid="edit-slot-counter"
                                          className={`font-hud-mono tabular-nums ${
                                            editNote.length >=
                                            MAX_CHECKPOINT_LENGTH
                                              ? "text-amber-300"
                                              : "text-zinc-400"
                                          }`}
                                        >
                                          {editNote.length}/
                                          {MAX_CHECKPOINT_LENGTH}
                                        </span>
                                      </div>
                                      <textarea
                                        id={`edit-note-${session.id}`}
                                        aria-label="Anotação do checkpoint"
                                        rows={2}
                                        maxLength={MAX_CHECKPOINT_LENGTH}
                                        value={editNote}
                                        disabled={isMutating}
                                        onChange={(e) =>
                                          setEditNote(
                                            e.target.value.slice(
                                              0,
                                              MAX_CHECKPOINT_LENGTH
                                            )
                                          )
                                        }
                                        placeholder="Descreva esse momento da campanha (opcional)"
                                        className="w-full resize-none rounded-sm border border-white/[0.1] bg-[#06070A] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
                                      />
                                    </div>

                                    {editError && (
                                      <p
                                        role="alert"
                                        className="rounded-sm border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200"
                                      >
                                        {editError}
                                      </p>
                                    )}

                                    <div className="flex items-center justify-end gap-2">
                                      <button
                                        type="button"
                                        disabled={isMutating}
                                        onClick={() => {
                                          setEditingId(null);
                                          setEditError(null);
                                        }}
                                        className="rounded-sm border border-white/[0.1] bg-[#06070A] px-3 py-1.5 text-xs text-zinc-300 hover:text-white"
                                      >
                                        Cancelar
                                      </button>
                                      <button
                                        type="submit"
                                        disabled={isMutating}
                                        className="hud-cut-sm font-hud-mono border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#38BDF8]/30 disabled:opacity-50"
                                      >
                                        {isMutating
                                          ? "Salvando..."
                                          : "Salvar alterações"}
                                      </button>
                                    </div>
                                  </form>
                                ) : isDeleting ? (
                                  <div className="mt-3 space-y-2.5 border-t border-rose-500/25 pt-3">
                                    <p className="text-xs text-rose-200">
                                      Apagar o{" "}
                                      <strong className="font-hud-mono">
                                        SLOT #{formatSlotNumber(slotNumber)}
                                      </strong>{" "}
                                      ({formatDurationCompact(
                                        session.durationMinutes
                                      )}
                                      )? O tempo total e o último checkpoint
                                      serão recalculados.
                                    </p>
                                    <div className="flex items-center justify-end gap-2">
                                      <button
                                        type="button"
                                        disabled={isMutating}
                                        onClick={() => setDeletingId(null)}
                                        className="rounded-sm border border-white/[0.1] bg-[#06070A] px-3 py-1.5 text-xs text-zinc-300 hover:text-white"
                                      >
                                        Cancelar
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isMutating}
                                        onClick={() =>
                                          void handleDelete(session.id)
                                        }
                                        className="font-hud-mono rounded-sm border border-rose-500/60 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-100 hover:bg-rose-500/30 disabled:opacity-50"
                                      >
                                        {isMutating
                                          ? "Apagando..."
                                          : "Confirmar exclusão"}
                                      </button>
                                    </div>
                                  </div>
                                ) : session.checkpointNote ? (
                                  <div className="mt-2.5 flex items-start gap-2 rounded-sm border border-white/[0.06] border-l-2 border-l-[#8B5CF6] bg-[#06070A]/80 px-3 py-2">
                                    <BookmarkCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" />
                                    <p className="break-words text-xs leading-relaxed text-zinc-200">
                                      “{session.checkpointNote}”
                                    </p>
                                  </div>
                                ) : (
                                  <p className="mt-2 text-xs italic text-zinc-500">
                                    Sessão registrada sem anotação de
                                    checkpoint.
                                  </p>
                                )}
                              </article>
                            </li>
                          );
                        }
                      )}
                    </ul>
                  )}
                </div>
              </motion.aside>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

function ConnectedCampaignDrawer({
  entry,
  open,
  onOpenChange,
  onOpenLogSession,
  onRegisterReplay: onRegisterReplayProp,
  onUpdateRun: onUpdateRunProp,
  onChangeStatus: onChangeStatusProp,
}: CampaignDrawerProps) {
  const { apiClient } = useOptionalAuth()!;
  const queryClient = useQueryClient();
  const gameId = entry?.gameId ?? null;
  const sessionsQuery = useGameSessionsQuery(gameId, open);
  const updateMutation = useUpdateSessionMutation(gameId);
  const deleteMutation = useDeleteSessionMutation(gameId);
  const [localRuns, setLocalRuns] = useState<CampaignRun[] | null>(null);

  useEffect(() => {
    setLocalRuns(null);
  }, [entry?.id, open]);

  const fallbackSessions = useMemo(
    () => (entry ? mapLogsToSessions(entry) : []),
    [entry]
  );

  const data = sessionsQuery.data;
  const sessions = data?.sessions ?? fallbackSessions;
  const totalMinutes = data?.totalMinutes ?? entry?.totalMinutes ?? 0;
  const sessionCount = data?.sessionCount ?? entry?.sessionCount ?? 0;
  const lastCheckpointNote =
    data?.lastCheckpointNote ??
    entry?.lastCheckpointNote ??
    entry?.lastNote ??
    null;

  const queryError =
    sessionsQuery.error instanceof ApiError
      ? sessionsQuery.error.message
      : sessionsQuery.error
        ? "Não foi possível carregar os save slots desta campanha."
        : null;

  const invalidateShelfAndGames = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["shelf"] }),
      queryClient.invalidateQueries({ queryKey: ["games"] }),
      queryClient.invalidateQueries({ queryKey: ["analytics"] }),
    ]);
  };

  return (
    <CampaignDrawerView
      entry={entry}
      open={open}
      onOpenChange={onOpenChange}
      onOpenLogSession={onOpenLogSession}
      runs={localRuns ?? entry?.runs ?? []}
      sessions={sessions}
      totalMinutes={totalMinutes}
      sessionCount={sessionCount}
      lastCheckpointNote={lastCheckpointNote}
      isLoading={sessionsQuery.isLoading && !data}
      errorMessage={queryError}
      isMutating={updateMutation.isPending || deleteMutation.isPending}
      canMutate
      canMutateRuns
      onSaveEdit={async (sessionId, payload) => {
        await updateMutation.mutateAsync({ sessionId, payload });
      }}
      onConfirmDelete={async (sessionId) => {
        await deleteMutation.mutateAsync(sessionId);
      }}
      onRegisterReplay={async (userGameId, payload) => {
        if (onRegisterReplayProp) {
          const updated = await onRegisterReplayProp(userGameId, payload);
          if (Array.isArray(updated)) setLocalRuns(updated);
          return;
        }
        const res = await registerReplayRequest(apiClient, userGameId, payload);
        setLocalRuns(res.runs);
        await invalidateShelfAndGames();
      }}
      onUpdateRun={async (userGameId, runId, payload) => {
        if (onUpdateRunProp) {
          const updated = await onUpdateRunProp(userGameId, runId, payload);
          if (Array.isArray(updated)) setLocalRuns(updated);
          return;
        }
        const res = await updateCampaignRunRequest(
          apiClient,
          userGameId,
          runId,
          payload
        );
        setLocalRuns(res.runs);
        await invalidateShelfAndGames();
      }}
      onChangeStatus={async (targetEntry, nextStatus) => {
        if (onChangeStatusProp) {
          await onChangeStatusProp(targetEntry, nextStatus);
          return;
        }
        await updateShelfStatusRequest(apiClient, targetEntry.gameId, nextStatus);
        await invalidateShelfAndGames();
      }}
    />
  );
}

export function CampaignDrawer(props: CampaignDrawerProps) {
  const auth = useOptionalAuth();
  const queryClient = useContext(QueryClientContext);
  const [localRuns, setLocalRuns] = useState<CampaignRun[] | null>(null);

  useEffect(() => {
    setLocalRuns(null);
  }, [props.entry?.id, props.open]);

  const fallbackSessions = useMemo(
    () => (props.entry ? mapLogsToSessions(props.entry) : []),
    [props.entry]
  );

  if (auth?.isAuthenticated && queryClient) {
    return <ConnectedCampaignDrawer {...props} />;
  }

  const canMutate = Boolean(props.onUpdateSession || props.onDeleteSession);
  const canMutateRuns = Boolean(props.onRegisterReplay || props.onUpdateRun);

  return (
    <CampaignDrawerView
      entry={props.entry}
      open={props.open}
      onOpenChange={props.onOpenChange}
      onOpenLogSession={props.onOpenLogSession}
      runs={localRuns ?? props.entry?.runs ?? []}
      sessions={fallbackSessions}
      totalMinutes={props.entry?.totalMinutes ?? 0}
      sessionCount={props.entry?.sessionCount ?? fallbackSessions.length}
      lastCheckpointNote={
        props.entry?.lastCheckpointNote ?? props.entry?.lastNote ?? null
      }
      isLoading={false}
      errorMessage={null}
      isMutating={false}
      canMutate={canMutate}
      canMutateRuns={canMutateRuns}
      onSaveEdit={async (sessionId, payload) => {
        await props.onUpdateSession?.(sessionId, payload);
      }}
      onConfirmDelete={async (sessionId) => {
        await props.onDeleteSession?.(sessionId);
      }}
      onRegisterReplay={
        props.onRegisterReplay
          ? async (userGameId, payload) => {
              const updated = await props.onRegisterReplay?.(
                userGameId,
                payload
              );
              if (Array.isArray(updated)) setLocalRuns(updated);
            }
          : undefined
      }
      onUpdateRun={
        props.onUpdateRun
          ? async (userGameId, runId, payload) => {
              const updated = await props.onUpdateRun?.(
                userGameId,
                runId,
                payload
              );
              if (Array.isArray(updated)) setLocalRuns(updated);
            }
          : undefined
      }
      onChangeStatus={props.onChangeStatus}
    />
  );
}
