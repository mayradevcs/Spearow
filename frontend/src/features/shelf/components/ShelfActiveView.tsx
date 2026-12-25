import { CirclePause, Play, RotateCcw } from "lucide-react";
import type { ShelfEntryDto, ShelfStatusSlug } from "../../../shared/api/types";
import { Ps2MemoryCardIcon } from "../../../shared/ui/Ps2MemoryCardIcon";
import { PlatformIcon } from "./PlatformIcon";
import { ShelfCardCoverButton } from "./ShelfCardParts";
import { ShelfStatusMenu } from "./ShelfStatusMenu";
import { buildShelfCardViewModel, getEntryMetaLine } from "./shelfCardHelpers";
import {
  SelectCheckbox,
  ShelfTable,
  startedRuns,
  TimeColumns,
  type ShelfViewProps,
} from "./shelfViewParts";

/** A anotação de onde parou, como citação e sem moldura. */
function Checkpoint({ entry, onOpen }: { entry: ShelfEntryDto; onOpen: (e: ShelfEntryDto) => void }) {
  const vm = buildShelfCardViewModel(entry);
  if (!vm.checkpoint) return null;
  const label = entry.pauseNoteAt
    ? `Nota de pausa · ${new Date(entry.pauseNoteAt).toLocaleDateString("pt-BR")}`
    : entry.noteFromSlot
      ? [vm.slotLabel, vm.lastPlayedLabel].filter(Boolean).join(" · ")
      : "Nota";
  return (
    <button
      type="button"
      onClick={() => onOpen(entry)}
      className={`hud-cut-sm block w-full px-2.5 py-1.5 text-left transition-colors ${
        vm.isPaused ? "bg-[#FBBF24]/10 hover:bg-[#FBBF24]/20" : "bg-[#34D399]/10 hover:bg-[#34D399]/20"
      }`}
    >
      <span className={`font-hud-mono flex items-center gap-1.5 text-[11px] ${vm.isPaused ? "text-[#FBBF24]" : "text-[#34D399]"}`}>
        {entry.pauseNoteAt || (vm.isPaused && !entry.noteFromSlot) ? (
          <CirclePause className="h-4 w-4 shrink-0" />
        ) : (
          <Ps2MemoryCardIcon className="h-4 w-4 shrink-0" />
        )}
        {label}
      </span>
      <span className="mt-0.5 line-clamp-2 text-xs italic text-zinc-100">“{vm.checkpoint}”</span>
    </button>
  );
}

/** Só a jogatina atual: onde está jogando e se é de novo. */
function CurrentPlaythrough({ entry }: { entry: ShelfEntryDto }) {
  const runs = startedRuns(entry);
  const current = [...runs].reverse().find((run) => run.completionTier === "None");
  const platform = current?.platform ?? entry.platform;
  const state = entry.status === "pausados" ? "Pausado" : entry.status === "abandonados" ? "Abandonado" : "Jogando";
  return (
    <p className="font-hud-mono flex flex-wrap items-center gap-x-2 text-xs text-zinc-200">
      <span className="inline-flex items-center gap-1.5">
        <PlatformIcon platform={platform} className="h-4 w-4 shrink-0" />
        <span>
          {state} no <span className="text-white">{platform}</span>
        </span>
      </span>
      {runs.some((run) => run.completionTier !== "None") && (
        <>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 text-[#38BDF8]">
            <RotateCcw className="h-3 w-3" />
            Replay
          </span>
        </>
      )}
    </p>
  );
}

export function ShelfActiveView({
  asList,
  onLogSession,
  onPause,
  onMoveStatus,
  ...props
}: ShelfViewProps & {
  asList: boolean;
  onLogSession: (entry: ShelfEntryDto) => void;
  onPause: (entry: ShelfEntryDto) => void;
  onMoveStatus: (entry: ShelfEntryDto, status: ShelfStatusSlug) => void;
}) {
  const renderActions = (entry: ShelfEntryDto) => {
    const isPaused = entry.status === "pausados";
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          disabled={Boolean(entry.isUnreleased)}
          onClick={() => onLogSession(entry)}
          className={`hud-cut-sm inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[#06110C] transition-[filter] hover:brightness-110 disabled:opacity-45 ${
            isPaused ? "bg-[#FBBF24]" : "bg-[#34D399]"
          }`}
        >
          <Play className="h-3 w-3 fill-current" />
          {isPaused ? "Retomar" : "Registrar sessão"}
        </button>
        {isPaused && (
          <button type="button" onClick={() => onPause(entry)} className="text-xs text-zinc-300 underline-offset-4 hover:text-white hover:underline">
            Editar nota
          </button>
        )}
        <ShelfStatusMenu
          status={entry.status}
          isUnreleased={Boolean(entry.isUnreleased)}
          onSelectStatus={(status) => onMoveStatus(entry, status)}
        />
      </div>
    );
  };

  if (asList) {
    return (
      <ShelfTable
        {...props}
        columns="md:grid-cols-[2.75rem_minmax(0,3fr)_minmax(0,4fr)_minmax(0,3fr)]"
        headings={["Jogatina", ""]}
        groups={[{ title: "", subtitle: "", entries: props.entries }]}
        renderCells={(entry) => (
          <>
            <div className="space-y-2">
              <CurrentPlaythrough entry={entry} />
              <Checkpoint entry={entry} onOpen={props.onOpen} />
            </div>
            {renderActions(entry)}
          </>
        )}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-5 pt-4 xl:grid-cols-2">
      {props.entries.map((entry) => {
        const vm = buildShelfCardViewModel(entry);
        return (
          <article key={entry.id} data-testid={`shelf-card-${entry.id}`} className="flex min-w-0 gap-4 border-t border-white/[0.12] pt-3.5">
            <SelectCheckbox entry={entry} {...props} className="mt-1" />
            <ShelfCardCoverButton
              entry={entry}
              onOpenCampaignDrawer={props.onOpen}
              className="group aspect-[3/4] w-20 shrink-0 self-start overflow-hidden rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] sm:w-28"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-2.5">
              <div>
                <button type="button" onClick={() => props.onOpen(entry)} className="text-left text-base font-semibold text-white hover:text-[#D8B4FE]">
                  {entry.title}
                </button>
                <p className="mt-0.5 text-[13px] text-slate-400">{getEntryMetaLine(entry)}</p>
              </div>
              <div className="space-y-2">
                <CurrentPlaythrough entry={entry} />
                {!vm.isPaused && <TimeColumns played={vm.playedTime} estimates={vm.estimates} />}
              </div>
              <Checkpoint entry={entry} onOpen={props.onOpen} />
              {renderActions(entry)}
            </div>
          </article>
        );
      })}
    </div>
  );
}
