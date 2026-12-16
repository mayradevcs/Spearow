import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import { Check, Clock, Command, Loader2, Plus, Search, Trophy, X } from "lucide-react";
import type {
  CatalogGameDto,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../../shared/api/types";
import {
  abbreviatePlatform,
  formatCampaignHours,
} from "../../../shared/lib/formatters";
import { useDebouncedValue } from "../../../shared/lib/useDebouncedValue";
import {
  buildCompletionYearOptions,
  buildPlatformOptions,
} from "../../shelf/lib/completionOptions";
import { useGameSearchQuery } from "../api/gamesApi";

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shelf: ShelfEntryDto[];
  onAddToWantToPlay: (game: CatalogGameDto, playedPlatform?: string) => Promise<void> | void;
  onOpenLogSession: (game: CatalogGameDto) => void;
  onAddGameWithStatus?: (payload: {
    game: CatalogGameDto;
    status: ShelfStatusSlug;
    platform: string;
    playedPlatform?: string;
    completionYear: number | null;
    checkpointNote?: string | null;
  }) => Promise<void> | void;
  onUpdateGameStatus?: (payload: {
    entry: ShelfEntryDto;
    status: ShelfStatusSlug;
    platform: string;
    playedPlatform?: string;
    completionYear: number | null;
    checkpointNote?: string | null;
  }) => Promise<void> | void;
  debounceMs?: number;
}

export function CommandPalette({
  open,
  onOpenChange,
  shelf,
  onAddToWantToPlay,
  onOpenLogSession,
  onAddGameWithStatus,
  onUpdateGameStatus,
  debounceMs = 300,
}: CommandPaletteProps) {
  const currentYear = new Date().getFullYear();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [addingGameId, setAddingGameId] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [configuringGameId, setConfiguringGameId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<ShelfStatusSlug>("finalizados");
  const [draftPlatform, setDraftPlatform] = useState("PC");
  const [draftYear, setDraftYear] = useState(String(currentYear));
  const [draftCheckpoint, setDraftCheckpoint] = useState("");
  const [quickPlatforms, setQuickPlatforms] = useState<Record<string, string>>({});
  const [isSavingConfig, setIsSavingConfig] = useState(false);

  const debouncedQuery = useDebouncedValue(query, debounceMs);
  const searchQuery = useGameSearchQuery(debouncedQuery, open);
  const results = searchQuery.data ?? [];

  // Atalho global Ctrl+K / Cmd+K
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => {
      window.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setActiveIndex(0);
      setAddingGameId(null);
      setAddError(null);
      setConfiguringGameId(null);
      setQuickPlatforms({});
      setIsSavingConfig(false);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [debouncedQuery]);

  const handleKeyDownInside = (e: React.KeyboardEvent) => {
    if (results.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    }
  };

  const handleAdd = async (game: CatalogGameDto, chosenPlatform?: string) => {
    setAddingGameId(game.id);
    setAddError(null);
    try {
      await onAddToWantToPlay(game, chosenPlatform);
    } catch (err) {
      setAddError(
        err instanceof Error
          ? err.message
          : "Não foi possível adicionar o jogo à estante."
      );
    } finally {
      setAddingGameId(null);
    }
  };

  const openStatusConfigurator = (
    game: CatalogGameDto,
    existingEntry: ShelfEntryDto | undefined,
    initialStatus: ShelfStatusSlug
  ) => {
    const platformOptions = buildPlatformOptions(
      game.officialPlatforms,
      existingEntry?.platform
    );
    const existingYear =
      existingEntry?.completionYear ??
      existingEntry?.completion?.completionYear ??
      null;

    setAddError(null);
    setConfiguringGameId(game.id);
    setDraftStatus(initialStatus);
    setDraftPlatform(
      existingEntry?.playedPlatform ||
        existingEntry?.platform ||
        quickPlatforms[game.id] ||
        platformOptions[0] ||
        "PC"
    );
    setDraftYear(existingYear !== null ? String(existingYear) : String(currentYear));
    setDraftCheckpoint(
      existingEntry?.status === "pausados"
        ? (existingEntry.lastCheckpointNote ?? existingEntry.lastNote ?? "").slice(0, 140)
        : ""
    );
  };

  const handleSaveStatusConfig = async (
    game: CatalogGameDto,
    existingEntry: ShelfEntryDto | undefined
  ) => {
    setAddError(null);
    setIsSavingConfig(true);
    const parsedYear = draftYear.trim() === "" ? null : Number(draftYear);
    const completionYear =
      draftStatus === "finalizados" &&
      parsedYear !== null &&
      Number.isFinite(parsedYear)
        ? parsedYear
        : null;

    const trimmedCheckpoint = draftCheckpoint.trim().slice(0, 140);
    const checkpointNote =
      draftStatus === "pausados" && trimmedCheckpoint.length > 0
        ? trimmedCheckpoint
        : undefined;

    try {
      if (existingEntry && onUpdateGameStatus) {
        await onUpdateGameStatus({
          entry: existingEntry,
          status: draftStatus,
          platform: draftPlatform,
          playedPlatform: draftPlatform,
          completionYear,
          ...(checkpointNote ? { checkpointNote } : {}),
        });
      } else if (onAddGameWithStatus) {
        await onAddGameWithStatus({
          game,
          status: draftStatus,
          platform: draftPlatform,
          playedPlatform: draftPlatform,
          completionYear,
          ...(checkpointNote ? { checkpointNote } : {}),
        });
      } else if (draftStatus === "quero-jogar") {
        await onAddToWantToPlay(game, draftPlatform);
      }
      setConfiguringGameId(null);
    } catch (err) {
      setAddError(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar o estado do jogo."
      );
    } finally {
      setIsSavingConfig(false);
    }
  };

  const isTestEnv =
    import.meta.env.MODE === "test" || import.meta.env.NODE_ENV === "test";

  const portalContent = open ? (
    <Dialog.Portal forceMount>
      <Dialog.Overlay asChild>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm"
        />
      </Dialog.Overlay>

      <Dialog.Content
        asChild
        onOpenAutoFocus={(e) => {
          if (isTestEnv) {
            e.preventDefault();
          }
        }}
      >
              <motion.div
                initial={{ opacity: 0, scale: 0.97, y: -8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: -8 }}
                transition={{ duration: 0.16, ease: "easeOut" }}
                onKeyDown={handleKeyDownInside}
                className="hud-panel hud-brackets fixed inset-x-4 top-[10vh] z-50 mx-auto max-w-2xl overflow-hidden rounded-sm shadow-2xl focus:outline-none"
              >
                <Dialog.Title className="sr-only">
                  Busca rápida de jogos
                </Dialog.Title>
                <Dialog.Description className="sr-only">
                  Busque jogos para adicionar em Quero Jogar ou registrar uma
                  sessão concluída.
                </Dialog.Description>

                {/* Barra de busca estilo Spotlight */}
                <div className="flex items-center gap-3 border-b border-white/[0.08] bg-[#06070A] px-4 py-3.5">
                  {searchQuery.isFetching ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#38BDF8]" />
                  ) : (
                    <Search className="h-4 w-4 shrink-0 text-zinc-400" />
                  )}

                  <input
                    type="search"
                    autoFocus
                    aria-label="Buscar jogos"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar qualquer campanha... (ex: Zelda, Persona 5, Silent Hill)"
                    className="flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                  />

                  <Dialog.Close
                    aria-label="Fechar busca"
                    className="rounded-lg border border-white/[0.07] bg-[#13161D] p-1 text-zinc-400 transition-colors hover:text-zinc-100"
                  >
                    <X className="h-4 w-4" />
                  </Dialog.Close>
                </div>

                {/* Lista de resultados */}
                <div className="max-h-[24rem] overflow-y-auto p-2">
                  {addError && (
                    <div
                      role="alert"
                      className="mb-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200"
                    >
                      {addError}
                    </div>
                  )}
                  {searchQuery.isError && results.length === 0 ? (
                    <div className="px-4 py-10 text-center" role="alert">
                      <p className="text-sm font-medium text-red-200">
                        Não foi possível buscar jogos no momento
                      </p>
                      <p className="mt-1 text-xs text-zinc-500">
                        Verifique sua conexão e tente novamente.
                      </p>
                    </div>
                  ) : results.length === 0 ? (
                    <div className="px-4 py-10 text-center">
                      <p className="text-sm font-medium text-zinc-300">
                        Nenhum jogo encontrado
                      </p>
                      <p className="mt-1 text-xs text-zinc-500">
                        Tente buscar por outro título ou gênero.
                      </p>
                    </div>
                  ) : (
                    <ul role="listbox" className="space-y-1">
                      {results.map((game, index) => {
                        const existingEntry = shelf.find(
                          (entry) =>
                            entry.gameId === game.id ||
                            (entry.igdbId !== undefined &&
                              game.igdbId > 0 &&
                              entry.igdbId === game.igdbId)
                        );
                        const isOnShelf = Boolean(existingEntry);
                        const isSelected = index === activeIndex;
                        const isAdding = addingGameId === game.id;
                        const isConfiguring = configuringGameId === game.id;
                        const platformOptions = buildPlatformOptions(
                          game.officialPlatforms,
                          existingEntry?.platform
                        );
                        const yearOptions = buildCompletionYearOptions(
                          game.releaseYear,
                          currentYear
                        );
                        const avgTimeLabel =
                          formatCampaignHours(game.mainStoryMinutes) ??
                          formatCampaignHours(game.explorerMinutes) ??
                          formatCampaignHours(game.timeToBeatNormallyMinutes);

                        return (
                          <li
                            key={game.id}
                            role="option"
                            aria-selected={isSelected}
                            onMouseEnter={() => setActiveIndex(index)}
                            className={`rounded-xl border px-3 py-2.5 transition-colors ${
                              isSelected
                                ? "border-white/[0.1] bg-[#0B0D11]"
                                : "border-transparent hover:bg-[#0B0D11]/60"
                            }`}
                          >
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex min-w-0 items-center gap-3">
                              {game.coverUrl ? (
                                <img
                                  src={game.coverUrl}
                                  alt={game.title}
                                  className="h-14 w-10 shrink-0 rounded-md border border-white/10 bg-[#0B0D11] object-cover"
                                />
                              ) : (
                                <div className="flex h-14 w-10 shrink-0 items-center justify-center rounded-md border border-white/10 bg-[#0B0D11] text-[10px] text-zinc-500">
                                  Capa
                                </div>
                              )}
                              <div className="min-w-0 space-y-1">
                                <div className="flex items-center gap-2">
                                  <p className="truncate text-sm font-semibold text-zinc-100">
                                    {game.title}
                                  </p>
                                  {game.releaseYear > 0 && (
                                    <span className="font-hud-mono shrink-0 text-[11px] text-zinc-500">
                                      {game.releaseYear}
                                    </span>
                                  )}
                                </div>

                                {(game.developer || avgTimeLabel) && (
                                  <p className="truncate text-xs text-zinc-300/90">
                                    {[
                                      game.developer,
                                      avgTimeLabel ? `Média ${avgTimeLabel}` : null,
                                    ]
                                      .filter(Boolean)
                                      .join(" • ")}
                                  </p>
                                )}

                                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                                  {(() => {
                                    const platforms =
                                      game.platforms.length > 0
                                        ? game.platforms
                                        : game.officialPlatforms;
                                    const visiblePlatforms = platforms.slice(0, 3);
                                    const extraPlatforms = Math.max(
                                      0,
                                      platforms.length - visiblePlatforms.length
                                    );
                                    const combinedTags = Array.from(
                                      new Set([
                                        ...game.genres,
                                        ...game.themes,
                                      ])
                                    );
                                    const visibleTags = combinedTags.slice(0, 3);
                                    const extraTags = Math.max(
                                      0,
                                      combinedTags.length - visibleTags.length
                                    );

                                    return (
                                      <>
                                        {visiblePlatforms.map((plat) => (
                                          <span
                                            key={plat}
                                            className="font-hud-mono rounded-sm border border-white/[0.1] bg-[#06070A] px-1.5 py-0.5 text-[10px] text-zinc-200"
                                          >
                                            {abbreviatePlatform(plat)}
                                          </span>
                                        ))}
                                        {extraPlatforms > 0 && (
                                          <span className="font-hud-mono rounded-sm border border-white/[0.08] bg-[#06070A] px-1.5 py-0.5 text-[10px] text-zinc-400">
                                            +{extraPlatforms}
                                          </span>
                                        )}
                                        {visibleTags.map((tag) => (
                                          <span
                                            key={tag}
                                            className="font-hud-mono rounded-sm border border-[#38BDF8]/25 bg-[#38BDF8]/10 px-1.5 py-0.5 text-[10px] text-[#BAE6FD]"
                                          >
                                            {tag}
                                          </span>
                                        ))}
                                        {extraTags > 0 && (
                                          <span className="font-hud-mono rounded-sm border border-white/[0.06] bg-[#06070A] px-1.5 py-0.5 text-[10px] text-zinc-400">
                                            +{extraTags}
                                          </span>
                                        )}
                                      </>
                                    );
                                  })()}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap shrink-0 items-center gap-1.5">
                              {isOnShelf ? (
                                <>
                                  <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300">
                                    <Check className="h-3.5 w-3.5" />
                                    <span>Na estante</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      isConfiguring
                                        ? setConfiguringGameId(null)
                                        : openStatusConfigurator(
                                            game,
                                            existingEntry,
                                            existingEntry?.status === "finalizados"
                                              ? "finalizados"
                                              : "finalizados"
                                          )
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-2.5 py-1.5 text-xs font-medium text-zinc-100 transition-colors hover:bg-[#8B5CF6]/25"
                                  >
                                    <Trophy className="h-3.5 w-3.5 text-[#8B5CF6]" />
                                    <span>
                                      {existingEntry?.status === "finalizados"
                                        ? "Alterar estado"
                                        : "Zerado"}
                                    </span>
                                  </button>
                                </>
                              ) : (
                                <>
                                  <label className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#06070A] px-2 py-1 text-[11px] text-zinc-400">
                                    <span className="font-hud-mono hidden sm:inline text-[10px] uppercase tracking-wider text-zinc-500">
                                      Onde vai jogar?
                                    </span>
                                    <select
                                      aria-label={`Onde vai jogar ${game.title}?`}
                                      value={
                                        quickPlatforms[game.id] ??
                                        game.officialPlatforms[0] ??
                                        "PC"
                                      }
                                      onChange={(e) =>
                                        setQuickPlatforms((prev) => ({
                                          ...prev,
                                          [game.id]: e.target.value,
                                        }))
                                      }
                                      className="bg-transparent text-xs font-medium text-zinc-100 focus:outline-none"
                                    >
                                      {platformOptions.map((opt) => (
                                        <option
                                          key={opt}
                                          value={opt}
                                          className="bg-[#06070A] text-zinc-100"
                                        >
                                          {opt}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                  <button
                                    type="button"
                                    disabled={isAdding}
                                    onClick={() =>
                                      void handleAdd(
                                        game,
                                        quickPlatforms[game.id] ??
                                          game.officialPlatforms[0] ??
                                          "PC"
                                      )
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#06070A] px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-[#38BDF8]/50 hover:text-white disabled:opacity-50"
                                  >
                                    <Plus className="h-3.5 w-3.5 text-[#38BDF8]" />
                                    <span>
                                      {isAdding ? "Adicionando..." : "Quero Jogar"}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      isConfiguring
                                        ? setConfiguringGameId(null)
                                        : openStatusConfigurator(
                                            game,
                                            undefined,
                                            "finalizados"
                                          )
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-2.5 py-1.5 text-xs font-medium text-zinc-100 transition-colors hover:bg-[#8B5CF6]/25"
                                  >
                                    <Trophy className="h-3.5 w-3.5 text-[#8B5CF6]" />
                                    <span>Zerado</span>
                                  </button>
                                </>
                              )}

                              {existingEntry?.status !== "finalizados" && (
                                <button
                                  type="button"
                                  onClick={() => onOpenLogSession(game)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#38BDF8]/30"
                                >
                                  <Clock className="h-3.5 w-3.5" />
                                  <span>Registrar sessão</span>
                                </button>
                              )}
                            </div>
                            </div>

                            {isConfiguring && (
                              <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-white/[0.08] pt-3 sm:grid-cols-3">
                                <label className="space-y-1 block">
                                  <span className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-400">
                                    Estado do jogo
                                  </span>
                                  <select
                                    aria-label="Estado do jogo"
                                    value={draftStatus}
                                    onChange={(e) =>
                                      setDraftStatus(
                                        e.target.value as ShelfStatusSlug
                                      )
                                    }
                                    className="w-full rounded-lg border border-white/[0.1] bg-[#06070A] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-[#8B5CF6]/60 focus:outline-none"
                                  >
                                    <option value="quero-jogar">
                                      Quero Jogar
                                    </option>
                                    <option value="jogando-agora">
                                      Jogando Agora
                                    </option>
                                    <option value="pausados">Pausado</option>
                                    <option value="finalizados">Zerado</option>
                                    <option value="abandonados">
                                      Abandonados
                                    </option>
                                  </select>
                                </label>

                                <label className="space-y-1 block">
                                  <span className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-400">
                                    Onde vai jogar?
                                  </span>
                                  <select
                                    aria-label="Plataforma"
                                    value={draftPlatform}
                                    onChange={(e) =>
                                      setDraftPlatform(e.target.value)
                                    }
                                    className="w-full rounded-lg border border-white/[0.1] bg-[#06070A] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-[#8B5CF6]/60 focus:outline-none"
                                  >
                                    {platformOptions.map((opt) => (
                                      <option key={opt} value={opt}>
                                        {opt}
                                      </option>
                                    ))}
                                  </select>
                                </label>

                                {draftStatus === "finalizados" && (
                                  <label className="space-y-1 block">
                                    <span className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-400">
                                      Ano em que zerou
                                    </span>
                                    <select
                                      aria-label="Ano em que zerou"
                                      value={draftYear}
                                      onChange={(e) =>
                                        setDraftYear(e.target.value)
                                      }
                                      className="w-full rounded-lg border border-white/[0.1] bg-[#06070A] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-[#8B5CF6]/60 focus:outline-none"
                                    >
                                      {yearOptions.map((year) => (
                                        <option key={year} value={String(year)}>
                                          {year}
                                        </option>
                                      ))}
                                      <option value="">Não informar ano</option>
                                    </select>
                                  </label>
                                )}

                                {draftStatus === "pausados" && (
                                  <label className="space-y-1 block sm:col-span-3">
                                    <div className="flex items-center justify-between">
                                      <span className="font-hud-mono block text-[10px] uppercase tracking-wider text-[#FBBF24]">
                                        Checkpoint de despedida (opcional)
                                      </span>
                                      <span className="font-hud-mono text-[10px] tabular-nums text-zinc-400">
                                        {draftCheckpoint.length}/140
                                      </span>
                                    </div>
                                    <input
                                      type="text"
                                      maxLength={140}
                                      aria-label="Checkpoint de despedida"
                                      value={draftCheckpoint}
                                      onChange={(e) =>
                                        setDraftCheckpoint(
                                          e.target.value.slice(0, 140)
                                        )
                                      }
                                      placeholder="Ex: Parei antes da dungeon de água — falta pegar a chave azul"
                                      className="w-full rounded-lg border border-[#F59E0B]/35 bg-[#06070A] px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#F59E0B]/70 focus:outline-none"
                                    />
                                  </label>
                                )}

                                <div className="sm:col-span-3 flex items-center justify-end gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => setConfiguringGameId(null)}
                                    className="rounded-lg border border-white/[0.08] bg-[#06070A] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white"
                                  >
                                    Cancelar
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isSavingConfig}
                                    onClick={() =>
                                      void handleSaveStatusConfig(
                                        game,
                                        existingEntry
                                      )
                                    }
                                    className="rounded-lg border border-[#8B5CF6]/60 bg-[#8B5CF6]/25 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#8B5CF6]/35 disabled:opacity-50"
                                  >
                                    {isSavingConfig
                                      ? "Salvando..."
                                      : "Salvar na estante"}
                                  </button>
                                </div>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Rodapé de atalhos */}
                <footer className="flex items-center justify-between border-t border-white/[0.07] bg-[#0B0D11]/80 px-4 py-2 text-[11px] text-zinc-500">
                  <span>
                    {debouncedQuery.trim().length >= 2
                      ? "Busca ao vivo • ↑↓ navegar • Esc fechar"
                      : "Digite 2+ letras para buscar • Esc fechar"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Command className="h-3 w-3" />
                    <span>Ctrl+K / Cmd+K</span>
                  </span>
                </footer>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
  ) : null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {isTestEnv ? portalContent : <AnimatePresence>{portalContent}</AnimatePresence>}
    </Dialog.Root>
  );
}
