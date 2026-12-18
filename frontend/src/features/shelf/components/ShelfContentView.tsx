import type { ReactNode } from "react";
import { Link } from "react-router";
import { motion } from "motion/react";
import {
  BookOpen,
  Check,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import type { ShelfEntryDto, ShelfStatusSlug } from "../../../shared/api/types";
import type { ShelfTabKey } from "../lib/shelfTabs";
import { CompletedCampaignCard } from "./CompletedCampaignCard";
import { CompletedSummaryBanner } from "./CompletedSummaryBanner";
import {
  ShelfCampaignCard,
  type ShelfViewMode,
} from "./ShelfCampaignCard";

function BulkSelectableCard({
  entry,
  isBulkEditing,
  isSelected,
  onToggleSelect,
  roundedClass = "rounded-lg",
  children,
}: {
  entry: ShelfEntryDto;
  isBulkEditing: boolean;
  isSelected: boolean;
  onToggleSelect: (gameId: string) => void;
  roundedClass?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`relative h-full ${roundedClass} transition-all ${
        isBulkEditing && isSelected
          ? "ring-2 ring-[#38BDF8] ring-offset-2 ring-offset-[#0B0F17]"
          : ""
      }`}
    >
      {isBulkEditing && (
        <button
          type="button"
          aria-label={`Selecionar ${entry.title}`}
          aria-pressed={isSelected}
          onClick={() => onToggleSelect(entry.gameId)}
          className={`absolute top-2.5 left-2.5 z-40 inline-flex h-6 w-6 items-center justify-center rounded-md border shadow-md transition-colors ${
            isSelected
              ? "border-[#38BDF8] bg-[#38BDF8] text-[#0B0F17]"
              : "border-white/30 bg-[#0B0F17]/90 text-transparent hover:border-[#38BDF8]"
          }`}
        >
          <Check className="h-3.5 w-3.5 stroke-[3]" />
        </button>
      )}
      {children}
    </div>
  );
}

export interface ShelfContentViewProps {
  tabEntriesCount: number;
  filteredEntries: ShelfEntryDto[];
  isCompletedTab: boolean;
  showingAbandoned: boolean;
  activeTab: ShelfTabKey;
  currentSectionLabel: string;
  viewMode: ShelfViewMode;
  isBulkEditing: boolean;
  selectedGameIds: string[];
  onToggleBulkSelection: (gameId: string) => void;
  onResetAllFilters: () => void;
  onOpenCommandPalette?: () => void;
  onOpenLogSession: (entry: ShelfEntryDto) => void;
  onCompleteGame: (entry: ShelfEntryDto) => void;
  onPauseGame: (entry: ShelfEntryDto) => void;
  onMoveStatus: (entry: ShelfEntryDto, nextStatus: ShelfStatusSlug) => void;
  onOpenCampaignDrawer: (entry: ShelfEntryDto) => void;
  onUpdatePlatform: (
    entry: ShelfEntryDto,
    playedPlatform: string
  ) => Promise<void>;
}

export function ShelfContentView({
  tabEntriesCount,
  filteredEntries,
  isCompletedTab,
  showingAbandoned,
  activeTab,
  currentSectionLabel,
  viewMode,
  isBulkEditing,
  selectedGameIds,
  onToggleBulkSelection,
  onResetAllFilters,
  onOpenCommandPalette,
  onOpenLogSession,
  onCompleteGame,
  onPauseGame,
  onMoveStatus,
  onOpenCampaignDrawer,
  onUpdatePlatform,
}: ShelfContentViewProps) {
  if (tabEntriesCount === 0) {
    return (
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-[#111622] px-6 py-14 text-center"
      >
        <BookOpen className="h-8 w-8 text-zinc-500" />
        <h2 className="mt-3 text-lg font-bold text-zinc-200">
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
    );
  }

  if (filteredEntries.length === 0) {
    return (
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-[#111622] px-6 py-12 text-center"
      >
        <SlidersHorizontal className="h-7 w-7 text-[#38BDF8]/80" />
        <h2 className="mt-3 text-base font-bold text-zinc-200">
          Nenhum jogo encontrado com esses filtros
        </h2>
        <p className="mt-1 max-w-sm text-xs text-zinc-400">
          Experimente ajustar o gênero, a data ou o tipo de jogo para ver suas
          outras campanhas em {currentSectionLabel}.
        </p>
        <button
          type="button"
          onClick={onResetAllFilters}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/45 bg-[#38BDF8]/15 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#38BDF8]/25"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[#38BDF8]" />
          <span>Limpar filtros</span>
        </button>
      </motion.section>
    );
  }

  const listGridClass =
    viewMode === "list"
      ? "flex flex-col gap-3"
      : isCompletedTab
        ? "grid grid-cols-1 xl:grid-cols-2 gap-4 items-start"
        : "grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch";

  if (isCompletedTab) {
    return (
      <div className="space-y-4">
        <CompletedSummaryBanner entries={filteredEntries} />
        <section
          data-testid={viewMode === "list" ? "shelf-list-view" : "shelf-grid-view"}
          className={listGridClass}
        >
          {filteredEntries.map((entry) => (
            <BulkSelectableCard
              key={entry.id}
              entry={entry}
              isBulkEditing={isBulkEditing}
              isSelected={selectedGameIds.includes(entry.gameId)}
              onToggleSelect={onToggleBulkSelection}
              roundedClass="rounded-lg"
            >
              <CompletedCampaignCard
                entry={entry}
                onOpenCampaignDrawer={onOpenCampaignDrawer}
              />
            </BulkSelectableCard>
          ))}
        </section>
      </div>
    );
  }

  return (
    <section
      data-testid={viewMode === "list" ? "shelf-list-view" : "shelf-grid-view"}
      className={listGridClass}
    >
      {filteredEntries.map((entry, idx) => (
        <BulkSelectableCard
          key={entry.id}
          entry={entry}
          isBulkEditing={isBulkEditing}
          isSelected={selectedGameIds.includes(entry.gameId)}
          onToggleSelect={onToggleBulkSelection}
        >
          <ShelfCampaignCard
            entry={entry}
            index={idx}
            viewMode={viewMode}
            onOpenLogSession={(selected) => {
              if (selected.status !== "finalizados") {
                onOpenLogSession(selected);
              }
            }}
            onCompleteGame={onCompleteGame}
            onPauseGame={onPauseGame}
            onMoveStatus={onMoveStatus}
            onEditCompletion={
              entry.status === "finalizados" ? onCompleteGame : undefined
            }
            onOpenCampaignDrawer={onOpenCampaignDrawer}
            onUpdatePlatform={onUpdatePlatform}
          />
        </BulkSelectableCard>
      ))}
    </section>
  );
}
