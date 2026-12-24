import { useState } from "react";
import { Clock, RotateCcw } from "lucide-react";
import { motion } from "motion/react";
import type { ShelfEntryDto, ShelfStatusSlug } from "../../../shared/api/types";
import { buildShelfCardViewModel } from "./shelfCardHelpers";
import { ShelfCampaignListCard } from "./ShelfCampaignListCard";
import { ShelfCardActions } from "./ShelfCardActions";
import {
  ShelfCardCheckpoint,
  ShelfCardCoverButton,
  ShelfCardPlatformBadge,
  ShelfCardReleaseYear,
} from "./ShelfCardParts";

export type ShelfViewMode = "grid" | "list";

export interface ShelfCampaignCardProps {
  entry: ShelfEntryDto;
  index?: number;
  viewMode?: ShelfViewMode;
  onOpenLogSession: (entry: ShelfEntryDto) => void;
  onCompleteGame?: (entry: ShelfEntryDto) => void;
  onPauseGame?: (entry: ShelfEntryDto) => void;
  onMoveStatus?: (entry: ShelfEntryDto, status: ShelfStatusSlug) => void;
  onEditCompletion?: (entry: ShelfEntryDto) => void;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
  onUpdatePlatform?: (
    entry: ShelfEntryDto,
    playedPlatform: string
  ) => Promise<void> | void;
}

export function ShelfCampaignCard({
  entry,
  index = 0,
  viewMode = "grid",
  onOpenLogSession,
  onCompleteGame,
  onPauseGame,
  onMoveStatus,
  onEditCompletion,
  onOpenCampaignDrawer,
  onUpdatePlatform,
}: ShelfCampaignCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const vm = buildShelfCardViewModel(entry);
  const showStatusMenu = Boolean(onMoveStatus || onCompleteGame || onPauseGame);
  const entryDelay = Math.min(index * 0.03, 0.24);

  const handleSelectStatus = (nextStatus: ShelfStatusSlug) => {
    if (nextStatus === "finalizados") {
      if (vm.isCompleted && onEditCompletion) {
        onEditCompletion(entry);
        return;
      }
      if (onCompleteGame) {
        onCompleteGame(entry);
        return;
      }
    }
    if (nextStatus === "pausados" && onPauseGame) {
      onPauseGame(entry);
      return;
    }
    onMoveStatus?.(entry, nextStatus);
  };

  if (viewMode === "list") {
    return (
      <ShelfCampaignListCard
        vm={vm}
        entryDelay={entryDelay}
        menuOpen={menuOpen}
        onMenuOpenChange={setMenuOpen}
        onOpenCampaignDrawer={onOpenCampaignDrawer}
        onUpdatePlatform={onUpdatePlatform}
        onOpenLogSession={onOpenLogSession}
        onPauseGame={onPauseGame}
        onEditCompletion={onEditCompletion}
        onSelectStatus={handleSelectStatus}
        showStatusMenu={showStatusMenu}
      />
    );
  }

  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: entryDelay, ease: "easeOut" }}
      data-testid={`shelf-card-${entry.id}`}
      className={`group/shelf relative flex h-full rounded-xl border border-white/10 bg-[#111622] p-3.5 transition-colors hover:border-white/20 ${
        menuOpen ? "z-30" : "z-0"
      }`}
    >
      <div className="flex flex-1 gap-3.5">
        <ShelfCardCoverButton
          entry={entry}
          onOpenCampaignDrawer={onOpenCampaignDrawer}
          className="group relative aspect-[3/4] w-20 sm:w-[88px] shrink-0 self-start overflow-hidden rounded-md border border-white/10 bg-[#0B0F17] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
        />

        <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-baseline justify-between gap-2">
              <button
                type="button"
                onClick={() => onOpenCampaignDrawer?.(entry)}
                className="min-w-0 flex-1 text-left focus:outline-none"
              >
                <h3
                  title={entry.title}
                  className="font-sans truncate text-sm sm:text-base font-semibold text-zinc-100 transition-colors hover:text-[#38BDF8]"
                >
                  {entry.title}
                </h3>
              </button>

              {!vm.isWantToPlay && (
                <ShelfCardReleaseYear
                  releaseYear={entry.releaseYear}
                  firstReleaseDate={entry.firstReleaseDate}
                  isUnreleased={entry.isUnreleased}
                />
              )}
            </div>

            {vm.isWantToPlay ? (
              <>
                {(vm.metaLine || vm.releaseLabel) && (
                  <p
                    className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-400"
                    title={[vm.metaLine, vm.releaseLabel].filter(Boolean).join(" · ")}
                  >
                    {vm.metaLine && <span className="truncate">{vm.metaLine}</span>}
                    {vm.metaLine && vm.releaseLabel && (
                      <span className="text-slate-600" aria-hidden="true">·</span>
                    )}
                    {vm.releaseLabel && (
                      <span className="shrink-0 tabular-nums">{vm.releaseLabel}</span>
                    )}
                  </p>
                )}

                <div className="font-hud-mono flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-zinc-400">
                  <ShelfCardPlatformBadge
                    entry={entry}
                    playedPlatform={null}
                    displayFallbackPlatforms={vm.wantToPlayPlatforms}
                    currentPlatformValue={vm.currentPlatformValue}
                    separator=" · "
                    onUpdatePlatform={onUpdatePlatform}
                  />

                  {vm.estimatedTimesLabel && (
                    <>
                      <span className="text-zinc-600" aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-zinc-400">
                        <Clock className="h-3 w-3 shrink-0 text-zinc-400" aria-hidden="true" />
                        <span className="tabular-nums">{vm.estimatedTimesLabel}</span>
                      </span>
                    </>
                  )}
                </div>
              </>
            ) : vm.isPaused ? (
              <>
                {vm.metaLine && (
                  <p className="truncate text-xs text-slate-400" title={vm.metaLine}>
                    {vm.metaLine}
                  </p>
                )}

                <div className="font-hud-mono mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-md bg-[#0B0F17]/75 px-2.5 py-1 text-[11px] text-zinc-300">
                  <span className="font-semibold text-[#38BDF8]">
                    Run #{Math.max(1, vm.runCount)}
                  </span>
                  <span className="text-zinc-600" aria-hidden="true">·</span>
                  <ShelfCardPlatformBadge
                    entry={entry}
                    playedPlatform={vm.playedPlatform}
                    displayFallbackPlatforms={vm.displayFallbackPlatforms}
                    currentPlatformValue={vm.currentPlatformValue}
                    onUpdatePlatform={onUpdatePlatform}
                  />
                  <span className="text-zinc-600" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#FBBF24]">
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#F59E0B]"
                      aria-hidden="true"
                    />
                    <span>Pausado</span>
                  </span>
                  {vm.lastPlayedLabel && (
                    <>
                      <span className="text-zinc-600" aria-hidden="true">·</span>
                      <span className="tabular-nums text-zinc-400">
                        Última sessão: {vm.lastPlayedLabel}
                      </span>
                    </>
                  )}
                </div>

                <ShelfCardCheckpoint
                  checkpoint={vm.checkpoint}
                  isPaused
                />
              </>
            ) : vm.isPlaying ? (
              <>
                {vm.metaLine && (
                  <p className="truncate text-xs text-slate-400" title={vm.metaLine}>
                    {vm.metaLine}
                  </p>
                )}

                <div className="font-hud-mono mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-md bg-[#0B0F17]/75 px-2.5 py-1 text-[11px] text-zinc-300">
                  <span className="font-semibold text-[#38BDF8]">
                    Run #{Math.max(1, vm.runCount)}
                  </span>
                  <span className="text-zinc-600" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-zinc-400">
                    <span>Jogando em:</span>
                    <ShelfCardPlatformBadge
                      entry={entry}
                      playedPlatform={vm.playedPlatform}
                      displayFallbackPlatforms={vm.displayFallbackPlatforms}
                      currentPlatformValue={vm.currentPlatformValue}
                      onUpdatePlatform={onUpdatePlatform}
                    />
                  </span>
                  {vm.isReplay && (
                    <>
                      <span className="text-zinc-600" aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-zinc-300">
                        <span>Replay</span>
                        <RotateCcw className="h-2.5 w-2.5 text-zinc-400" aria-hidden="true" />
                      </span>
                    </>
                  )}
                  {vm.lastPlayedLabel && (
                    <>
                      <span className="text-zinc-600" aria-hidden="true">·</span>
                      <span className="tabular-nums text-zinc-400">
                        Última sessão: {vm.lastPlayedLabel}
                      </span>
                    </>
                  )}
                </div>

                <ShelfCardCheckpoint
                  checkpoint={vm.checkpoint}
                  isPaused={false}
                  isPlaying
                  slotLabel={vm.slotLabel}
                />
              </>
            ) : (
              <>
                <div className="font-hud-mono flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-zinc-400">
                  <ShelfCardPlatformBadge
                    entry={entry}
                    playedPlatform={vm.playedPlatform}
                    displayFallbackPlatforms={vm.displayFallbackPlatforms}
                    currentPlatformValue={vm.currentPlatformValue}
                    onUpdatePlatform={onUpdatePlatform}
                  />

                  {vm.runCount > 1 && (
                    <>
                      <span className="text-zinc-600" aria-hidden="true">·</span>
                      <span className="text-[#BAE6FD]">Run #{vm.runCount}</span>
                    </>
                  )}

                  {vm.lastPlayedLabel && (
                    <>
                      <span className="text-zinc-600" aria-hidden="true">·</span>
                      <span className="tabular-nums text-zinc-400">
                        {vm.lastPlayedLabel}
                      </span>
                    </>
                  )}
                </div>

                <ShelfCardCheckpoint
                  checkpoint={vm.checkpoint}
                  isPaused={false}
                />
              </>
            )}
          </div>

          <div className="flex min-w-0 items-center justify-between gap-2 pt-1">
            <ShelfCardActions
              entry={entry}
              isCompleted={vm.isCompleted}
              isPaused={vm.isPaused}
              lastSessionDurationLabel={vm.lastSessionDurationLabel}
              placement="up"
              onOpenLogSession={onOpenLogSession}
              onPauseGame={onPauseGame}
              onEditCompletion={onEditCompletion}
              onSelectStatus={handleSelectStatus}
              onMenuOpenChange={setMenuOpen}
              showStatusMenu={showStatusMenu}
            />
          </div>
        </div>
      </div>
    </motion.article>
  );
}
