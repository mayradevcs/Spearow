import { motion } from "motion/react";
import { Clock, Trophy } from "lucide-react";
import type { ShelfEntryDto, ShelfStatusSlug } from "../../../shared/api/types";
import type { ShelfCardViewModel } from "./shelfCardHelpers";
import { ShelfCardActions } from "./ShelfCardActions";
import {
  ShelfCardCheckpoint,
  ShelfCardCoverButton,
  ShelfCardPlatformBadge,
  ShelfCardReleaseYear,
} from "./ShelfCardParts";

export interface ShelfCampaignListCardProps {
  vm: ShelfCardViewModel;
  entryDelay: number;
  menuOpen: boolean;
  onMenuOpenChange: (open: boolean) => void;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
  onUpdatePlatform?: (
    entry: ShelfEntryDto,
    playedPlatform: string
  ) => Promise<void> | void;
  onOpenLogSession: (entry: ShelfEntryDto) => void;
  onPauseGame?: (entry: ShelfEntryDto) => void;
  onEditCompletion?: (entry: ShelfEntryDto) => void;
  onSelectStatus: (status: ShelfStatusSlug) => void;
  showStatusMenu: boolean;
}

export function ShelfCampaignListCard({
  vm,
  entryDelay,
  menuOpen,
  onMenuOpenChange,
  onOpenCampaignDrawer,
  onUpdatePlatform,
  onOpenLogSession,
  onPauseGame,
  onEditCompletion,
  onSelectStatus,
  showStatusMenu,
}: ShelfCampaignListCardProps) {
  const { entry } = vm;

  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: entryDelay, ease: "easeOut" }}
      data-testid={`shelf-card-${entry.id}`}
      className={`relative flex flex-col gap-3 rounded-xl border border-white/10 bg-[#111622] p-3.5 transition-colors hover:border-white/20 sm:flex-row sm:items-center ${
        menuOpen ? "z-30" : "z-0"
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <ShelfCardCoverButton
          entry={entry}
          onOpenCampaignDrawer={onOpenCampaignDrawer}
          className="group relative aspect-[3/4] w-14 shrink-0 overflow-hidden rounded-md border border-white/10 bg-[#0B0F17] focus:outline-none focus:ring-1 focus:ring-[#38BDF8] sm:w-16"
        />

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-baseline gap-2">
            <button
              type="button"
              onClick={() => onOpenCampaignDrawer?.(entry)}
              className="min-w-0 text-left focus:outline-none"
            >
              <h3 className="font-sans truncate text-sm sm:text-base font-semibold tracking-tight text-zinc-100 transition-colors hover:text-[#38BDF8]">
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
          ) : (
            <div className="font-hud-mono flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-zinc-400">
              {vm.isCompleted ? (
                <span className="inline-flex items-center gap-1 font-semibold text-[#D8B4FE]">
                  <Trophy className="h-3 w-3 shrink-0 text-[#C084FC]" />
                  <span>
                    {vm.completionYear
                      ? `${vm.currentPlatformValue} · ${vm.completionYear}`
                      : vm.currentPlatformValue}
                  </span>
                </span>
              ) : (
                <ShelfCardPlatformBadge
                  entry={entry}
                  playedPlatform={vm.playedPlatform}
                  displayFallbackPlatforms={vm.displayFallbackPlatforms}
                  currentPlatformValue={vm.currentPlatformValue}
                  onUpdatePlatform={onUpdatePlatform}
                />
              )}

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
          )}

          <ShelfCardCheckpoint
            checkpoint={vm.checkpoint}
            isPaused={vm.isPaused}
          />
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
        <ShelfCardActions
          entry={entry}
          isCompleted={vm.isCompleted}
          isPaused={vm.isPaused}
          placement="down"
          onOpenLogSession={onOpenLogSession}
          onPauseGame={onPauseGame}
          onEditCompletion={onEditCompletion}
          onSelectStatus={onSelectStatus}
          onMenuOpenChange={onMenuOpenChange}
          showStatusMenu={showStatusMenu}
        />
      </div>
    </motion.article>
  );
}
