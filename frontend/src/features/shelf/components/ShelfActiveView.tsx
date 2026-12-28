import { Play, RotateCcw } from "lucide-react";
import type { ShelfEntryDto, ShelfStatusSlug } from "../../../shared/api/types";
import type { ShelfEntryWithDlc } from "../../../shared/dlc/dlcEntries";
import { PlatformIcon } from "../../../shared/ui/PlatformIcon";
import { ShelfStatusMenu } from "./ShelfStatusMenu";
import { buildShelfCardViewModel } from "./shelfCardHelpers";
import {
  GameRow,
  GroupSection,
  ShelfTable,
  startedRuns,
  TimeColumns,
  type ShelfViewProps,
} from "./shelfViewParts";
import { Checkpoint, ShelfCardCoverButton } from "./ShelfCardParts";

function CurrentPlaythrough({ entry }: { entry: ShelfEntryDto }) {
  const runs = startedRuns(entry);
  const current = [...runs].reverse().find((run) => run.completionTier === "None");
  const platform = current?.platform ?? entry.platform;
  const state = entry.status === "pausados" ? "Pausado" : "Jogando";
  return (
    <p className="font-hud-mono flex flex-wrap items-center gap-x-2 text-xs text-zinc-200">
      <span className="inline-flex items-center gap-1.5">
        <PlatformIcon platform={platform} className="h-4 w-4 shrink-0" />
        <span>
          {state} no <span className="text-white">{platform}</span>
        </span>
      </span>
      {!(entry as ShelfEntryWithDlc).dlc && runs.some((run) => run.completionTier !== "None") && (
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
  const renderActions = (entry: ShelfEntryWithDlc) => {
    const isPaused = entry.status === "pausados";
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          disabled={Boolean(entry.isUnreleased)}
          onClick={() => onLogSession(entry)}
          className={`botao-principal inline-flex items-center gap-1.5 px-3 py-1.5 text-[0.6875rem] font-semibold disabled:opacity-45 ${
            isPaused ? "[--cor:#fbbf24]" : "[--cor:#34d399]"
          }`}
        >
          <Play className="h-3 w-3 fill-current" />
          {isPaused ? "Retomar" : "Registrar sessão"}
        </button>
        {isPaused && !entry.dlc && (
          <button type="button" onClick={() => onPause(entry)} className="text-xs text-zinc-300 underline-offset-4 hover:text-white hover:underline">
            Editar nota
          </button>
        )}
        {entry.dlc ? (
          <>
            <button type="button" onClick={() => onMoveStatus(entry, "finalizados")} className="text-xs text-zinc-300 underline-offset-4 hover:text-white hover:underline">
              Zerei a DLC
            </button>
            {!isPaused && (
              <button type="button" onClick={() => onMoveStatus(entry, "pausados")} className="text-xs text-zinc-300 underline-offset-4 hover:text-white hover:underline">
                Pausar DLC
              </button>
            )}
          </>
        ) : (
          <ShelfStatusMenu
            status={entry.status}
            isUnreleased={Boolean(entry.isUnreleased)}
            onSelectStatus={(status) => onMoveStatus(entry, status)}
          />
        )}
      </div>
    );
  };

  const listed: ShelfEntryWithDlc[] = props.entries;
  const isNested = (entry: ShelfEntryWithDlc) =>
    entry.status === "pausados" && listed.some((other) => other.id === entry.dlc?.baseEntryId);
  const cards = listed.filter((entry) => !isNested(entry));
  const renderDlcs = (base: ShelfEntryDto) =>
    listed
      .filter((entry) => isNested(entry) && entry.dlc?.baseEntryId === base.id)
      .map((entry) => (
        <div key={entry.id} data-testid={`shelf-card-${entry.id}`} className="flex min-w-0 items-center gap-3 border-t border-white/10 pt-2.5">
          <ShelfCardCoverButton
            entry={entry}
            onOpenCampaignDrawer={props.onOpen}
            className="aspect-[3/4] w-11 shrink-0 overflow-hidden rounded border border-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          />
          <div className="min-w-0 flex-1">
            <button type="button" onClick={() => props.onOpen(entry)} className="block max-w-full break-words text-left text-sm font-semibold text-white hover:text-[#D8B4FE]">
              <span className="font-hud-mono mr-2 text-xs font-medium text-[#F472B6]">DLC</span>
              {entry.title}
            </button>
            {entry.lastCheckpointNote && (
              <p className="truncate text-[0.8125rem] italic text-slate-300" title={entry.lastCheckpointNote}>
                “{entry.lastCheckpointNote}”
              </p>
            )}
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <button type="button" onClick={() => onLogSession(entry)} className="inline-flex items-center gap-1 font-semibold text-[#FBBF24] underline-offset-4 hover:underline">
                <Play className="h-3 w-3 fill-current" />
                Retomar DLC
              </button>
              <button type="button" onClick={() => onMoveStatus(entry, "finalizados")} className="text-zinc-300 underline-offset-4 hover:text-white hover:underline">
                Zerei a DLC
              </button>
            </div>
          </div>
        </div>
      ));

  if (asList) {
    return (
      <ShelfTable
        {...props}
        columns="md:grid-cols-[2.75rem_minmax(0,3fr)_minmax(0,4fr)_minmax(0,3fr)]"
        headings={["Jogatina", ""]}
        groups={[{ title: "", subtitle: "", entries: cards }]}
        renderCells={(entry) => (
          <>
            <div className="space-y-2">
              <CurrentPlaythrough entry={entry} />
              <Checkpoint entry={entry} onOpen={props.onOpen} />
            </div>
            {renderActions(entry)}
            <div className="col-start-2 space-y-3 md:col-start-3 md:col-end-5">{renderDlcs(entry)}</div>
          </>
        )}
      />
    );
  }

  const showingPaused = props.entries[0]?.status === "pausados";

  return (
    <GroupSection title={showingPaused ? "Pausado" : "Jogando agora"} subtitle={String(cards.length)}>
      {cards.map((entry) => {
        const vm = buildShelfCardViewModel(entry);
        return (
          <GameRow key={entry.id} {...props} entry={entry}>
            <div className="mt-2.5 flex flex-col gap-2.5">
              <div className="space-y-2">
                <CurrentPlaythrough entry={entry} />
                {!(entry as ShelfEntryWithDlc).dlc && !vm.isPaused && <TimeColumns played={vm.playedTime} estimates={vm.estimates} />}
              </div>
              <Checkpoint entry={entry} onOpen={props.onOpen} />
              {renderActions(entry)}
              {renderDlcs(entry)}
            </div>
          </GameRow>
        );
      })}
    </GroupSection>
  );
}
