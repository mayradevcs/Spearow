import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import {
  ArchiveX,
  ArrowUpDown,
  Bookmark,
  BookOpen,
  Building2,
  Calendar,
  Check,
  Clock,
  Gamepad2,
  Layers,
  LayoutGrid,
  List,
  Monitor,
  PauseCircle,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tags,
  Trash2,
  Trophy,
  X,
  type LucideIcon,
} from "lucide-react";
import type {
  AnalyticsDto,
  PlayerProgressionSummary,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../shared/api/types";
import { formatDurationCompact } from "../../shared/lib/formatters";
import { useAuth } from "../../app/AuthContext";
import { CampaignDrawer, LogSessionModal } from "../sessions";
import {
  fetchMyShelfWithProgression,
  updateShelfStatusRequest,
} from "./api/shelfApi";
import { CompleteGameModal } from "./components/CompleteGameModal";
import {
  CompletedCampaignCard,
  resolveCompletedRuns,
} from "./components/CompletedCampaignCard";
import { PauseGameModal } from "./components/PauseGameModal";
import { RankProgressionHud } from "./components/RankProgressionHud";
import {
  ShelfCampaignCard,
  type ShelfViewMode,
} from "./components/ShelfCampaignCard";
import { ShelfFilterDropdown } from "./components/ShelfFilterDropdown";
import { useShelfFilters } from "./hooks/useShelfFilters";
import {
  getDateFilterLabel,
  getGameTypeFilterLabel,
  getSortLabel,
  SHELF_SORT_OPTIONS,
  type ShelfDateFilterValue,
  type ShelfGameTypeFilterValue,
  type ShelfSortOption,
} from "./lib/shelfFilters";

export interface ShelfPageProps {
  shelf?: ShelfEntryDto[];
  progression?: PlayerProgressionSummary | null;
  analytics?: AnalyticsDto;
  onCompleteGame?: (
    entryId: string,
    payload: {
      completedMainStory: boolean;
      completed100Percent: boolean;
      completionYear: number | null;
      platform?: string;
    }
  ) => Promise<void>;
  onMoveStatus?: (
    entryId: string,
    status: Exclude<ShelfStatusSlug, "finalizados">,
    options?: {
      checkpointNote?: string | null;
      platform?: string;
      playedPlatform?: string | null;
      completionYear?: number | null;
    }
  ) => Promise<void>;
  onBulkMoveStatus?: (gameIds: string[], status: ShelfStatusSlug) => Promise<void>;
  onBulkRemoveFromShelf?: (gameIds: string[]) => Promise<void>;
  onOpenCommandPalette?: () => void;
}

type ShelfTabKey = "jogando-agora" | "pausados" | "quero-jogar" | "zerados";

interface ShelfTabConfig {
  key: ShelfTabKey;
  slug: string;
  label: string;
  matchStatus: ShelfStatusSlug;
  icon: LucideIcon;
  activeTextClass: string;
  activePillClass: string;
  ambientOrbClass: string;
  subtitle: string;
}

const SHELF_TABS: ShelfTabConfig[] = [
  {
    key: "jogando-agora",
    slug: "jogando-agora",
    label: "Jogando Agora",
    matchStatus: "jogando-agora",
    icon: Gamepad2,
    activeTextClass: "text-[#6EE7B7]",
    activePillClass: "border-[#10B981]/50 bg-[#10B981]/15",
    ambientOrbClass: "bg-[#10B981]/12",
    subtitle: "Suas campanhas ativas e o último checkpoint de cada jornada.",
  },
  {
    key: "pausados",
    slug: "pausados",
    label: "Pausado",
    matchStatus: "pausados",
    icon: PauseCircle,
    activeTextClass: "text-[#FCD34D]",
    activePillClass: "border-[#F59E0B]/50 bg-[#F59E0B]/15",
    ambientOrbClass: "bg-[#F59E0B]/12",
    subtitle:
      "Campanhas em pausa sem culpa — seu último checkpoint fica salvo para quando você voltar.",
  },
  {
    key: "quero-jogar",
    slug: "quero-jogar",
    label: "Quero Jogar",
    matchStatus: "quero-jogar",
    icon: Bookmark,
    activeTextClass: "text-[#7DD3FC]",
    activePillClass: "border-[#38BDF8]/45 bg-[#38BDF8]/15",
    ambientOrbClass: "bg-[#38BDF8]/12",
    subtitle: "Sua fila curada de próximas histórias para começar sem pressa.",
  },
  {
    key: "zerados",
    slug: "zerados",
    label: "Zerados",
    matchStatus: "finalizados",
    icon: Trophy,
    activeTextClass: "text-[#D8B4FE]",
    activePillClass: "border-[#8B5CF6]/50 bg-[#8B5CF6]/18",
    ambientOrbClass: "bg-[#8B5CF6]/14",
    subtitle: "Sua galeria pessoal de campanhas concluídas ao longo dos anos.",
  },
];

function resolveActiveTab(statusSlug?: string): ShelfTabKey {
  if (statusSlug === "pausados" || statusSlug === "pausado") return "pausados";
  if (statusSlug === "quero-jogar") return "quero-jogar";
  if (
    statusSlug === "zerado" ||
    statusSlug === "zerados" ||
    statusSlug === "finalizados"
  ) {
    return "zerados";
  }
  return "jogando-agora";
}

export function ShelfPage({
  shelf: shelfProp,
  progression: progressionProp,
  onCompleteGame,
  onMoveStatus,
  onBulkMoveStatus,
  onBulkRemoveFromShelf,
  onOpenCommandPalette,
}: ShelfPageProps) {
  const { statusSlug } = useParams<{ statusSlug?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { apiClient, isAuthenticated, openAuthModal } = useAuth();

  const [sessionModalEntry, setSessionModalEntry] =
    useState<ShelfEntryDto | null>(null);
  const [drawerGameId, setDrawerGameId] = useState<string | null>(null);
  const [completingEntry, setCompletingEntry] =
    useState<ShelfEntryDto | null>(null);
  const [pausingEntry, setPausingEntry] =
    useState<ShelfEntryDto | null>(null);
  const [viewMode, setViewMode] = useState<ShelfViewMode>("grid");
  const [showingAbandoned, setShowingAbandoned] = useState(false);
  const [filtersExpanded, setFiltersExpanded] = useState(true);
  const [isBulkEditing, setIsBulkEditing] = useState(false);
  const [selectedGameIds, setSelectedGameIds] = useState<string[]>([]);
  const [bulkTargetStatus, setBulkTargetStatus] =
    useState<ShelfStatusSlug>("jogando-agora");
  const [confirmingBulkRemove, setConfirmingBulkRemove] = useState(false);
  const [isApplyingBulk, setIsApplyingBulk] = useState(false);
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);

  const shelfQuery = useQuery({
    queryKey: ["shelf", "hud"],
    queryFn: () => fetchMyShelfWithProgression(apiClient),
    enabled: isAuthenticated,
  });

  const effectiveShelf = useMemo(() => {
    if (isAuthenticated) {
      return shelfQuery.data?.items ?? shelfProp ?? [];
    }
    return shelfProp ?? [];
  }, [isAuthenticated, shelfQuery.data, shelfProp]);

  const effectiveProgression = useMemo(() => {
    if (isAuthenticated) {
      return shelfQuery.data?.progression ?? progressionProp ?? null;
    }
    return progressionProp ?? null;
  }, [isAuthenticated, shelfQuery.data, progressionProp]);

  const drawerEntry = useMemo(
    () => effectiveShelf.find((item) => item.gameId === drawerGameId) ?? null,
    [effectiveShelf, drawerGameId]
  );

  const activeTab = resolveActiveTab(
    statusSlug ?? searchParams.get("status") ?? undefined
  );
  const isCompletedTab = activeTab === "zerados" && !showingAbandoned;
  const currentTabConfig =
    SHELF_TABS.find((t) => t.key === activeTab) ?? SHELF_TABS[0]!;

  const abandonedEntries = useMemo(
    () => effectiveShelf.filter((e) => e.status === "abandonados"),
    [effectiveShelf]
  );

  const tabEntries = useMemo(() => {
    if (showingAbandoned && abandonedEntries.length > 0) {
      return abandonedEntries;
    }
    return effectiveShelf.filter(
      (e) => e.status === currentTabConfig.matchStatus
    );
  }, [
    effectiveShelf,
    currentTabConfig.matchStatus,
    showingAbandoned,
    abandonedEntries,
  ]);

  const {
    filters,
    setFilters,
    setQuery,
    setPlatform,
    setGenre,
    setTheme,
    setDeveloper,
    setDateFilter,
    setGameType,
    setSortBy,
    resetFilters,
    filteredEntries,
    options: filterOptions,
    activeFilterChips,
    hasActiveFilters,
  } = useShelfFilters(tabEntries, {
    isCompletedTab: !showingAbandoned && activeTab === "zerados",
  });

  const heroCoverUrl =
    filteredEntries[0]?.coverUrl ??
    tabEntries[0]?.coverUrl ??
    effectiveShelf.find((e) => Boolean(e.coverUrl))?.coverUrl ??
    null;

  const totalMinutesInTab = tabEntries.reduce(
    (sum, e) => sum + e.totalMinutes,
    0
  );

  const toggleBulkSelection = (gameId: string) => {
    setConfirmingBulkRemove(false);
    setSelectedGameIds((prev) =>
      prev.includes(gameId)
        ? prev.filter((id) => id !== gameId)
        : [...prev, gameId]
    );
  };

  const handleBulkSelectAll = () => {
    setConfirmingBulkRemove(false);
    const visibleIds = filteredEntries.map((e) => e.gameId);
    const allSelected =
      visibleIds.length > 0 &&
      visibleIds.every((id) => selectedGameIds.includes(id));
    setSelectedGameIds(allSelected ? [] : visibleIds);
  };

  const handleApplyBulkStatus = async () => {
    if (selectedGameIds.length === 0) return;
    setIsApplyingBulk(true);
    setBulkFeedback(null);
    try {
      if (onBulkMoveStatus) {
        await onBulkMoveStatus(selectedGameIds, bulkTargetStatus);
      } else {
        for (const id of selectedGameIds) {
          const entry = effectiveShelf.find((s) => s.gameId === id || s.id === id);
          if (!entry) continue;
          if (bulkTargetStatus === "finalizados") {
            await handleConfirmCompletion(entry, {
              completionYear: new Date().getFullYear(),
              platform: entry.playedPlatform ?? entry.platform,
            });
          } else {
            await handleCardMoveStatus(entry, bulkTargetStatus);
          }
        }
      }
      setBulkFeedback(
        `${selectedGameIds.length} ${selectedGameIds.length === 1 ? "jogo atualizado" : "jogos atualizados"}.`
      );
      setSelectedGameIds([]);
      setConfirmingBulkRemove(false);
    } finally {
      setIsApplyingBulk(false);
    }
  };

  const handleConfirmBulkRemove = async () => {
    if (selectedGameIds.length === 0 || !onBulkRemoveFromShelf) return;
    setIsApplyingBulk(true);
    setBulkFeedback(null);
    try {
      await onBulkRemoveFromShelf(selectedGameIds);
      setBulkFeedback(
        `${selectedGameIds.length} ${selectedGameIds.length === 1 ? "jogo removido" : "jogos removidos"} da estante.`
      );
      setSelectedGameIds([]);
      setConfirmingBulkRemove(false);
    } finally {
      setIsApplyingBulk(false);
    }
  };

  const handleOpenCompleteModal = (entry: ShelfEntryDto) => {
    if (!isAuthenticated && !onCompleteGame) {
      openAuthModal("login");
      return;
    }
    setCompletingEntry(entry);
  };

  const handleOpenPauseModal = (entry: ShelfEntryDto) => {
    if (!isAuthenticated && !onMoveStatus) {
      openAuthModal("login");
      return;
    }
    setPausingEntry(entry);
  };

  const handleConfirmPause = async (
    entry: ShelfEntryDto,
    payload: { checkpointNote: string | null }
  ) => {
    const wasAlreadyPaused = entry.status === "pausados";
    if (onMoveStatus) {
      await onMoveStatus(entry.id, "pausados", {
        checkpointNote: payload.checkpointNote,
      });
    } else {
      await updateShelfStatusRequest(apiClient, entry.gameId, "pausados", {
        checkpointNote: payload.checkpointNote,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["shelf"] }),
        queryClient.invalidateQueries({ queryKey: ["games"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics"] }),
      ]);
    }

    if (!wasAlreadyPaused) {
      setShowingAbandoned(false);
      navigate("/estante/pausados");
    }
  };

  const handleConfirmCompletion = async (
    entry: ShelfEntryDto,
    payload: { completionYear: number | null; platform: string }
  ) => {
    const wasAlreadyCompleted = entry.status === "finalizados";
    if (onCompleteGame) {
      await onCompleteGame(entry.id, {
        completedMainStory: true,
        completed100Percent: false,
        completionYear: payload.completionYear,
        platform: payload.platform,
      });
    } else {
      await updateShelfStatusRequest(apiClient, entry.gameId, "finalizados", {
        completionYear: payload.completionYear,
        platform: payload.platform,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["shelf"] }),
        queryClient.invalidateQueries({ queryKey: ["games"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics"] }),
      ]);
    }

    if (!wasAlreadyCompleted) {
      setShowingAbandoned(false);
      navigate("/estante/zerados");
    }
  };

  const handleCardMoveStatus = async (
    entry: ShelfEntryDto,
    nextStatus: ShelfStatusSlug
  ) => {
    if (nextStatus === "finalizados") {
      handleOpenCompleteModal(entry);
      return;
    }

    if (nextStatus === "pausados") {
      handleOpenPauseModal(entry);
      return;
    }

    const nonCompleted = nextStatus as Exclude<ShelfStatusSlug, "finalizados">;
    if (onMoveStatus) {
      await onMoveStatus(entry.id, nonCompleted);
    } else if (isAuthenticated) {
      await updateShelfStatusRequest(apiClient, entry.gameId, nonCompleted);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["shelf"] }),
        queryClient.invalidateQueries({ queryKey: ["games"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics"] }),
      ]);
    } else {
      openAuthModal("login");
    }
  };

  const handleCardUpdatePlatform = async (
    entry: ShelfEntryDto,
    playedPlatform: string
  ) => {
    if (onMoveStatus && entry.status !== "finalizados") {
      await onMoveStatus(entry.id, entry.status, {
        platform: playedPlatform,
        playedPlatform,
      });
      return;
    }

    if (onCompleteGame && entry.status === "finalizados") {
      await onCompleteGame(entry.id, {
        completedMainStory: true,
        completed100Percent: false,
        completionYear: entry.completionYear ?? entry.completion?.completionYear ?? null,
        platform: playedPlatform,
      });
      return;
    }

    if (isAuthenticated) {
      await updateShelfStatusRequest(apiClient, entry.gameId, entry.status, {
        completionYear: entry.completionYear ?? entry.completion?.completionYear ?? null,
        platform: playedPlatform,
        playedPlatform,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["shelf"] }),
        queryClient.invalidateQueries({ queryKey: ["games"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics"] }),
      ]);
      return;
    }

    openAuthModal("login");
  };

  const currentSectionLabel = showingAbandoned
    ? "Abandonados"
    : currentTabConfig.label;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      className="space-y-6 pb-10"
    >
      {effectiveProgression && (
        <RankProgressionHud progression={effectiveProgression} />
      )}

      {/* Header clean da Estante com Ambient Cover Glow suave */}
      <section className="hud-panel hud-brackets relative overflow-hidden rounded-sm p-6 sm:p-7">
        {heroCoverUrl && (
          <img
            src={heroCoverUrl}
            alt=""
            aria-hidden="true"
            data-testid="shelf-ambient-glow"
            className="pointer-events-none absolute -top-12 left-0 h-64 w-full scale-125 object-cover blur-3xl opacity-20 transition-all duration-700"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06070A]/90 via-[#06070A]/78 to-[#06070A]/88"
        />
        <motion.div
          aria-hidden="true"
          animate={{ opacity: [0.5, 0.85, 0.5] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          className={`pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full blur-3xl ${currentTabConfig.ambientOrbClass}`}
        />

        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <p className="font-hud-mono text-[10px] font-semibold uppercase tracking-widest text-[#38BDF8]">
              [ DIÁRIO DE CAMPANHAS // ESTANTE ]
            </p>
            <h1 className="font-pixel text-2xl font-bold tracking-tight text-zinc-100 sm:text-3xl">
              Minha Estante
            </h1>
            <p className="max-w-xl text-sm text-zinc-400">
              {showingAbandoned
                ? "Jogos deixados de lado que você pode retomar quando quiser."
                : currentTabConfig.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Telemetria inline discreta (zero caixas BI) */}
            <div className="font-hud-mono flex items-center gap-4 border-l-2 border-[#38BDF8]/60 pl-3 text-xs text-zinc-300 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Gamepad2 className="h-3.5 w-3.5 text-[#38BDF8]" />
                <strong className="font-semibold text-zinc-100">
                  {tabEntries.length}
                </strong>
                <span className="text-zinc-400">
                  {tabEntries.length === 1 ? "jogo" : "jogos"}
                </span>
              </span>
              <span className="text-zinc-700" aria-hidden="true">
                /
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#8B5CF6]" />
                <strong className="font-semibold text-zinc-100">
                  {totalMinutesInTab > 0
                    ? formatDurationCompact(totalMinutesInTab)
                    : "0m"}
                </strong>
              </span>
            </div>

            {onOpenCommandPalette && (
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={onOpenCommandPalette}
                className="hud-cut-sm font-hud-mono inline-flex items-center gap-1.5 border border-[#8B5CF6]/55 bg-[#8B5CF6]/20 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#8B5CF6]/30 hud-glow-violet"
              >
                <Plus className="h-3.5 w-3.5 text-[#C084FC]" />
                <span>Adicionar jogo</span>
              </motion.button>
            )}
          </div>
        </div>

        {/* Navegação de abas oficiais com spring layoutId */}
        <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
          <nav
            aria-label="Abas da estante"
            className="inline-flex flex-wrap gap-1 rounded-xl border border-white/[0.08] bg-[#06070A]/85 p-1"
          >
            {SHELF_TABS.map((tab) => {
              const count = effectiveShelf.filter(
                (e) => e.status === tab.matchStatus
              ).length;
              const isActive = !showingAbandoned && tab.key === activeTab;
              const Icon = tab.icon;

              return (
                <Link
                  key={tab.key}
                  to={`/estante/${tab.slug}`}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => {
                    setShowingAbandoned(false);
                    setFilters((prev) => ({
                      ...prev,
                      dateFilter:
                        prev.dateFilter.startsWith("completed:") &&
                        tab.key !== "zerados"
                          ? "all"
                          : prev.dateFilter,
                    }));
                  }}
                  className={`relative rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                    isActive
                      ? tab.activeTextClass
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="shelf-active-tab"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      className={`absolute inset-0 rounded-lg border shadow-sm ${tab.activePillClass}`}
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                    <span className="font-hud-mono rounded-md bg-white/[0.08] px-1.5 py-0.5 text-[11px] tabular-nums text-zinc-200">
                      {count}
                    </span>
                  </span>
                </Link>
              );
            })}
          </nav>

          {abandonedEntries.length > 0 && (
            <button
              type="button"
              onClick={() => setShowingAbandoned((prev) => !prev)}
              className={`font-hud-mono inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                showingAbandoned
                  ? "border-white/25 bg-white/[0.1] text-white"
                  : "border-white/[0.08] bg-[#06070A]/75 text-zinc-400 hover:border-white/20 hover:text-zinc-200"
              }`}
            >
              <ArchiveX className="h-3.5 w-3.5" />
              <span>Abandonados</span>
              <span className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[10px] tabular-nums text-zinc-300">
                {abandonedEntries.length}
              </span>
            </button>
          )}
        </div>
      </section>

      {/* Barra de Controle: Busca + Filtros Dinâmicos + Ordenação + Modo de Visão */}
      <section
        aria-label="Filtros e organização da estante"
        className="hud-panel relative z-20 rounded-sm p-3.5 space-y-3"
      >
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          {/* Busca rápida inline (título ou estúdio) */}
          <div className="relative flex flex-1 items-center rounded-lg border border-white/[0.08] bg-[#06070A]/90 px-3 py-2 transition-colors focus-within:border-[#38BDF8]/55 lg:max-w-sm">
            <Search className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
            <input
              type="search"
              aria-label="Buscar jogos na estante"
              value={filters.query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por título ou estúdio..."
              className="ml-2.5 w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
            />
            {filters.query.length > 0 && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => setQuery("")}
                className="ml-1.5 rounded p-0.5 text-zinc-500 transition-colors hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              data-testid="shelf-results-counter"
              className="font-hud-mono text-[11px] text-zinc-400 tabular-nums"
            >
              Exibindo {filteredEntries.length} de {tabEntries.length}{" "}
              {tabEntries.length === 1 ? "campanha" : "campanhas"}
            </span>

            <button
              type="button"
              aria-expanded={filtersExpanded}
              onClick={() => setFiltersExpanded((prev) => !prev)}
              className={`font-hud-mono inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                filtersExpanded
                  ? "border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#BAE6FD]"
                  : "border-white/[0.08] bg-[#06070A]/90 text-zinc-300 hover:text-white"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>{filtersExpanded ? "Ocultar filtros" : "Filtros"}</span>
            </button>

            {filteredEntries.length > 0 && (
              <button
                type="button"
                aria-pressed={isBulkEditing}
                onClick={() => {
                  setIsBulkEditing((prev) => !prev);
                  setSelectedGameIds([]);
                  setConfirmingBulkRemove(false);
                  setBulkFeedback(null);
                }}
                className={`font-hud-mono inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                  isBulkEditing
                    ? "border-[#38BDF8]/65 bg-[#38BDF8]/20 text-white"
                    : "border-white/[0.08] bg-[#06070A]/90 text-zinc-300 hover:border-[#38BDF8]/50 hover:text-white"
                }`}
              >
                <Layers className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span>
                  {isBulkEditing ? "Sair da edição em massa" : "Editar em massa"}
                </span>
              </button>
            )}

            <ShelfFilterDropdown
              label="Ordenar estante"
              activeLabel={getSortLabel(filters.sortBy)}
              value={filters.sortBy}
              icon={ArrowUpDown}
              options={SHELF_SORT_OPTIONS}
              showAllOption={false}
              align="right"
              onChange={(next) => setSortBy(next as ShelfSortOption)}
            />

            {/* Alternador de visualização Galeria / Lista */}
            <div
              role="group"
              aria-label="Modo de visualização"
              className="inline-flex items-center rounded-lg border border-white/[0.08] bg-[#06070A]/90 p-0.5"
            >
              <button
                type="button"
                aria-label="Visualização em galeria"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
                className={`relative rounded-md p-1.5 transition-colors ${
                  viewMode === "grid"
                    ? "text-[#38BDF8]"
                    : "text-zinc-500 hover:text-zinc-200"
                }`}
              >
                {viewMode === "grid" && (
                  <motion.span
                    layoutId="shelf-view-mode"
                    transition={{ type: "spring", stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-md border border-[#38BDF8]/35 bg-[#38BDF8]/15"
                  />
                )}
                <LayoutGrid className="relative z-10 h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Visualização em lista"
                aria-pressed={viewMode === "list"}
                onClick={() => setViewMode("list")}
                className={`relative rounded-md p-1.5 transition-colors ${
                  viewMode === "list"
                    ? "text-[#38BDF8]"
                    : "text-zinc-500 hover:text-zinc-200"
                }`}
              >
                {viewMode === "list" && (
                  <motion.span
                    layoutId="shelf-view-mode"
                    transition={{ type: "spring", stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-md border border-[#38BDF8]/35 bg-[#38BDF8]/15"
                  />
                )}
                <List className="relative z-10 h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Seletores dinâmicos combináveis (derivados exclusivamente dos jogos da estante) */}
        {filtersExpanded && (
          <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-2.5">
            {filterOptions.platforms.length > 0 && (
              <ShelfFilterDropdown
                label="Filtrar por plataforma"
                activeLabel={
                  filters.platform === "all" ? "Plataforma" : filters.platform
                }
                value={filters.platform}
                icon={Monitor}
                allLabel="Todas as plataformas"
                options={filterOptions.platforms}
                onChange={setPlatform}
              />
            )}

            <ShelfFilterDropdown
              label="Filtrar por gênero"
              activeLabel={filters.genre === "all" ? "Gênero" : filters.genre}
              value={filters.genre}
              icon={Tags}
              allLabel="Todos os gêneros"
              options={filterOptions.genres}
              onChange={setGenre}
            />

            {filterOptions.themes.length > 0 && (
              <ShelfFilterDropdown
                label="Filtrar por tema"
                activeLabel={filters.theme === "all" ? "Tema" : filters.theme}
                value={filters.theme}
                icon={Sparkles}
                allLabel="Todos os temas"
                options={filterOptions.themes}
                onChange={setTheme}
              />
            )}

            {filterOptions.developers.length > 0 && (
              <ShelfFilterDropdown
                label="Filtrar por estúdio"
                activeLabel={
                  filters.developer === "all" ? "Estúdio" : filters.developer
                }
                value={filters.developer}
                icon={Building2}
                allLabel="Todos os estúdios"
                options={filterOptions.developers}
                onChange={setDeveloper}
              />
            )}

            <ShelfFilterDropdown
              label="Filtrar por data"
              activeLabel={getDateFilterLabel(filters.dateFilter)}
              value={filters.dateFilter}
              icon={Calendar}
              allLabel="Todas as datas"
              groups={filterOptions.dateGroups}
              onChange={(next) => setDateFilter(next as ShelfDateFilterValue)}
            />

            <ShelfFilterDropdown
              label="Filtrar por tipo de jogo"
              activeLabel={getGameTypeFilterLabel(filters.gameType)}
              value={filters.gameType}
              icon={SlidersHorizontal}
              allLabel="Todos os tipos"
              groups={filterOptions.gameTypeGroups}
              onChange={(next) =>
                setGameType(next as ShelfGameTypeFilterValue)
              }
            />
          </div>
        )}

        {/* Chips de filtros ativos com animação suave */}
        <AnimatePresence initial={false}>
          {hasActiveFilters && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeFilterChips.map((chip) => (
                    <motion.button
                      key={chip.key}
                      type="button"
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.92 }}
                      onClick={chip.onClear}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-2 py-0.5 text-[11px] font-medium text-[#BAE6FD] transition-colors hover:border-[#38BDF8]/65 hover:text-white"
                    >
                      <span>{chip.label}</span>
                      <X className="h-3 w-3 opacity-80" />
                    </motion.button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={resetFilters}
                  className="font-hud-mono inline-flex items-center gap-1 text-[11px] text-zinc-400 transition-colors hover:text-[#38BDF8]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Limpar filtros</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {bulkFeedback && (
        <div
          role="status"
          className="rounded-sm border border-[#10B981]/40 bg-[#10B981]/10 px-3.5 py-2 text-xs font-medium text-[#10B981]"
        >
          {bulkFeedback}
        </div>
      )}

      {isBulkEditing && filteredEntries.length > 0 && (
        <div
          data-testid="shelf-bulk-toolbar"
          className="hud-panel flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#38BDF8]/35 bg-[#0D1017] p-3"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-hud-mono text-xs font-semibold text-[#38BDF8] tabular-nums">
              {selectedGameIds.length}{" "}
              {selectedGameIds.length === 1 ? "selecionado" : "selecionados"}
            </span>
            <button
              type="button"
              onClick={handleBulkSelectAll}
              className="font-hud-mono rounded-sm border border-white/[0.1] bg-[#06070A] px-2.5 py-1 text-[10px] uppercase tracking-wider text-zinc-300 hover:border-[#38BDF8]/50 hover:text-white"
            >
              {filteredEntries.every((e) => selectedGameIds.includes(e.gameId))
                ? "Limpar seleção"
                : "Selecionar todos"}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Mover selecionados para"
              value={bulkTargetStatus}
              disabled={isApplyingBulk}
              onChange={(e) =>
                setBulkTargetStatus(e.target.value as ShelfStatusSlug)
              }
              className="font-hud-mono rounded-sm border border-white/[0.12] bg-[#06070A] px-2.5 py-1.5 text-[11px] text-zinc-100 focus:border-[#38BDF8] focus:outline-none"
            >
              <option value="jogando-agora">Jogando Agora</option>
              <option value="pausados">Pausado</option>
              <option value="quero-jogar">Quero Jogar</option>
              <option value="finalizados">Zerado</option>
            </select>

            <button
              type="button"
              disabled={selectedGameIds.length === 0 || isApplyingBulk}
              onClick={() => void handleApplyBulkStatus()}
              className="font-hud-mono rounded-sm border border-[#38BDF8]/55 bg-[#38BDF8]/20 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#38BDF8]/30 disabled:opacity-45"
            >
              Aplicar status
            </button>

            {onBulkRemoveFromShelf &&
              (confirmingBulkRemove ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isApplyingBulk}
                    onClick={() => void handleConfirmBulkRemove()}
                    className="font-hud-mono rounded-sm border border-rose-500/70 bg-rose-600/80 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-600 disabled:opacity-50"
                  >
                    Confirmar remoção ({selectedGameIds.length})
                  </button>
                  <button
                    type="button"
                    disabled={isApplyingBulk}
                    onClick={() => setConfirmingBulkRemove(false)}
                    className="font-hud-mono rounded-sm border border-white/[0.1] bg-[#06070A] px-2.5 py-1.5 text-[11px] text-zinc-300 hover:text-white"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={selectedGameIds.length === 0 || isApplyingBulk}
                  onClick={() => setConfirmingBulkRemove(true)}
                  className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-rose-500/45 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-45"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Remover</span>
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Conteúdo: Galeria Poster-First ou Lista Compacta */}
      {tabEntries.length === 0 ? (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="hud-panel hud-brackets flex flex-col items-center justify-center rounded-sm px-6 py-14 text-center"
        >
          <BookOpen className="h-8 w-8 text-zinc-500" />
          <h2 className="font-pixel mt-3 text-lg font-bold text-zinc-200">
            Nenhuma campanha em {currentSectionLabel}
          </h2>
          <p className="mt-1 max-w-sm text-xs text-zinc-400">
            {!showingAbandoned && activeTab === "pausados"
              ? "Pausar um RPG longo com um checkpoint de despedida tira o peso do Jogando Agora sem jogar o jogo fora."
              : "Adicione jogos pelo catálogo ou registre uma nova sessão para atualizar sua estante."}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {onOpenCommandPalette && (
              <button
                type="button"
                onClick={onOpenCommandPalette}
                className="hud-cut-sm border border-[#8B5CF6]/55 bg-[#8B5CF6]/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#8B5CF6]/30"
              >
                Registrar jogo
              </button>
            )}
            <Link
              to="/catalogo"
              className="hud-cut-sm border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#38BDF8]/30"
            >
              Explorar catálogo
            </Link>
          </div>
        </motion.section>
      ) : filteredEntries.length === 0 ? (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="hud-panel flex flex-col items-center justify-center rounded-sm px-6 py-12 text-center"
        >
          <SlidersHorizontal className="h-7 w-7 text-[#38BDF8]/80" />
          <h2 className="font-pixel mt-3 text-base font-bold text-zinc-200">
            Nenhum jogo encontrado com esses filtros
          </h2>
          <p className="mt-1 max-w-sm text-xs text-zinc-400">
            Experimente ajustar o gênero, a data ou o tipo de jogo para ver suas
            outras campanhas em {currentSectionLabel}.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/45 bg-[#38BDF8]/15 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#38BDF8]/25"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>Limpar filtros</span>
          </button>
        </motion.section>
      ) : isCompletedTab ? (
        <div className="space-y-4">
          {(() => {
            const allCompletedRuns = filteredEntries.flatMap((item) =>
              resolveCompletedRuns(item)
            );
            const platforms = new Set(
              allCompletedRuns.map((run) => run.platform.trim().toLowerCase())
            );
            const years = allCompletedRuns
              .map((run) => run.completedYear)
              .filter((y): y is number => typeof y === "number" && y > 0)
              .sort((a, b) => a - b);
            const replays = allCompletedRuns.filter((run) => run.isReplay).length;
            const yearSpan =
              years.length > 1 && years[0] !== years[years.length - 1]
                ? `${years[0]} → ${years[years.length - 1]}`
                : years.length > 0
                  ? String(years[years.length - 1])
                  : null;

            return (
              <div
                data-testid="shelf-completed-summary"
                className="hud-panel flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#8B5CF6]/30 bg-[#0D1017] px-4 py-3"
              >
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-[#C084FC]" />
                    <div>
                      <p className="font-hud-mono text-[10px] font-semibold uppercase tracking-widest text-[#C084FC]">
                        [ HALL DE ZERADOS ]
                      </p>
                      <p className="text-xs text-zinc-400">
                        Abra uma campanha para editar ano, estilo ou registrar replay em outra plataforma.
                      </p>
                    </div>
                  </div>

                  <div className="font-hud-mono flex flex-wrap items-center gap-3 border-l border-white/[0.08] pl-4 text-[11px] text-zinc-300 tabular-nums">
                    <span>
                      <strong className="text-white">
                        {allCompletedRuns.length}
                      </strong>{" "}
                      {allCompletedRuns.length === 1 ? "zerada" : "zeradas"}
                    </span>
                    <span className="text-zinc-600">•</span>
                    <span>
                      <strong className="text-white">{platforms.size}</strong>{" "}
                      {platforms.size === 1 ? "plataforma" : "plataformas"}
                    </span>
                    {replays > 0 && (
                      <>
                        <span className="text-zinc-600">•</span>
                        <span className="text-[#D8B4FE]">
                          <strong>{replays}</strong>{" "}
                          {replays === 1 ? "replay" : "replays"}
                        </span>
                      </>
                    )}
                    {yearSpan && (
                      <>
                        <span className="text-zinc-600">•</span>
                        <span className="text-zinc-400">{yearSpan}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          <section
            data-testid={
              viewMode === "list" ? "shelf-list-view" : "shelf-grid-view"
            }
            className={
              viewMode === "list"
                ? "flex flex-col gap-3"
                : "grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch"
            }
          >
            {filteredEntries.map((entry) => {
              const isSelected = selectedGameIds.includes(entry.gameId);
              return (
                <div
                  key={entry.id}
                  className={`relative h-full rounded-md transition-all ${
                    isBulkEditing && isSelected
                      ? "ring-2 ring-[#38BDF8] ring-offset-2 ring-offset-[#06070A]"
                      : ""
                  }`}
                >
                  {isBulkEditing && (
                    <button
                      type="button"
                      aria-label={`Selecionar ${entry.title}`}
                      aria-pressed={isSelected}
                      onClick={() => toggleBulkSelection(entry.gameId)}
                      className={`absolute top-2.5 left-2.5 z-40 inline-flex h-6 w-6 items-center justify-center rounded-sm border shadow-md transition-colors ${
                        isSelected
                          ? "border-[#38BDF8] bg-[#38BDF8] text-[#06070A]"
                          : "border-white/30 bg-[#06070A]/90 text-transparent hover:border-[#38BDF8]"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </button>
                  )}
                  <CompletedCampaignCard
                    entry={entry}
                    onOpenCampaignDrawer={(selected) =>
                      setDrawerGameId(selected.gameId)
                    }
                  />
                </div>
              );
            })}
          </section>
        </div>
      ) : viewMode === "list" ? (
        <section
          data-testid="shelf-list-view"
          className="flex flex-col gap-3"
        >
          {filteredEntries.map((entry, idx) => {
            const isSelected = selectedGameIds.includes(entry.gameId);
            return (
              <div
                key={entry.id}
                className={`relative h-full rounded-sm transition-all ${
                  isBulkEditing && isSelected
                    ? "ring-2 ring-[#38BDF8] ring-offset-2 ring-offset-[#06070A]"
                    : ""
                }`}
              >
                {isBulkEditing && (
                  <button
                    type="button"
                    aria-label={`Selecionar ${entry.title}`}
                    aria-pressed={isSelected}
                    onClick={() => toggleBulkSelection(entry.gameId)}
                    className={`absolute top-2.5 left-2.5 z-40 inline-flex h-6 w-6 items-center justify-center rounded-sm border shadow-md transition-colors ${
                      isSelected
                        ? "border-[#38BDF8] bg-[#38BDF8] text-[#06070A]"
                        : "border-white/30 bg-[#06070A]/90 text-transparent hover:border-[#38BDF8]"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </button>
                )}
                <ShelfCampaignCard
                  entry={entry}
                  index={idx}
                  viewMode="list"
                  onOpenLogSession={(selected) => {
                    if (selected.status !== "finalizados") {
                      setSessionModalEntry(selected);
                    }
                  }}
                  onCompleteGame={handleOpenCompleteModal}
                  onPauseGame={handleOpenPauseModal}
                  onMoveStatus={(selected, nextStatus) =>
                    void handleCardMoveStatus(selected, nextStatus)
                  }
                  onEditCompletion={
                    entry.status === "finalizados"
                      ? handleOpenCompleteModal
                      : undefined
                  }
                  onOpenCampaignDrawer={(selected) =>
                    setDrawerGameId(selected.gameId)
                  }
                  onUpdatePlatform={handleCardUpdatePlatform}
                />
              </div>
            );
          })}
        </section>
      ) : (
        <section
          data-testid="shelf-grid-view"
          className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch"
        >
          {filteredEntries.map((entry, idx) => {
            const isSelected = selectedGameIds.includes(entry.gameId);
            return (
              <div
                key={entry.id}
                className={`relative h-full rounded-sm transition-all ${
                  isBulkEditing && isSelected
                    ? "ring-2 ring-[#38BDF8] ring-offset-2 ring-offset-[#06070A]"
                    : ""
                }`}
              >
                {isBulkEditing && (
                  <button
                    type="button"
                    aria-label={`Selecionar ${entry.title}`}
                    aria-pressed={isSelected}
                    onClick={() => toggleBulkSelection(entry.gameId)}
                    className={`absolute top-2.5 left-2.5 z-40 inline-flex h-6 w-6 items-center justify-center rounded-sm border shadow-md transition-colors ${
                      isSelected
                        ? "border-[#38BDF8] bg-[#38BDF8] text-[#06070A]"
                        : "border-white/30 bg-[#06070A]/90 text-transparent hover:border-[#38BDF8]"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </button>
                )}
                <ShelfCampaignCard
                  entry={entry}
                  index={idx}
                  viewMode="grid"
                  onOpenLogSession={(selected) => {
                    if (selected.status !== "finalizados") {
                      setSessionModalEntry(selected);
                    }
                  }}
                  onCompleteGame={handleOpenCompleteModal}
                  onPauseGame={handleOpenPauseModal}
                  onMoveStatus={(selected, nextStatus) =>
                    void handleCardMoveStatus(selected, nextStatus)
                  }
                  onEditCompletion={
                    entry.status === "finalizados"
                      ? handleOpenCompleteModal
                      : undefined
                  }
                  onOpenCampaignDrawer={(selected) =>
                    setDrawerGameId(selected.gameId)
                  }
                  onUpdatePlatform={handleCardUpdatePlatform}
                />
              </div>
            );
          })}
        </section>
      )}

      {/* Gaveta de Save Slots (Linha do Tempo da Campanha) */}
      <CampaignDrawer
        entry={drawerEntry}
        open={drawerEntry !== null}
        onOpenChange={(open) => {
          if (!open) setDrawerGameId(null);
        }}
        onOpenLogSession={(selected) => {
          if (selected.status !== "finalizados") {
            setSessionModalEntry(selected);
          }
        }}
        onChangeStatus={handleCardMoveStatus}
      />

      {/* Modal de Registro Manual de Sessão */}
      <LogSessionModal
        entry={sessionModalEntry}
        open={sessionModalEntry !== null}
        onOpenChange={(open) => {
          if (!open) setSessionModalEntry(null);
        }}
        onLogged={(wasPromotedToPlaying) => {
          if (
            wasPromotedToPlaying &&
            (activeTab === "quero-jogar" || activeTab === "pausados")
          ) {
            navigate("/estante/jogando-agora");
          }
        }}
      />

      <PauseGameModal
        entry={pausingEntry}
        open={pausingEntry !== null}
        onOpenChange={(open) => {
          if (!open) setPausingEntry(null);
        }}
        onConfirm={handleConfirmPause}
      />

      <CompleteGameModal
        entry={completingEntry}
        open={completingEntry !== null}
        onOpenChange={(open) => {
          if (!open) setCompletingEntry(null);
        }}
        onConfirm={handleConfirmCompletion}
      />
    </motion.div>
  );
}
