import { Play, RotateCcw } from "lucide-react";
import type { ShelfEntryDto, ShelfStatusSlug } from "../../../shared/api/types";
import type { ShelfEntryWithDlc } from "../../../shared/dlc/dlcEntries";
import { PlatformIcon } from "../../../shared/ui/PlatformIcon";
import { Checkpoint } from "./ShelfCardParts";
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

/** Só a jogatina atual: onde está jogando e se é de novo. */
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
          className={`hud-cut-sm inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[#06110C] transition-[filter] hover:brightness-110 disabled:opacity-45 ${
            isPaused ? "bg-[#FBBF24]" : "bg-[#34D399]"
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

  const showingPaused = props.entries[0]?.status === "pausados";

  return (
    <GroupSection title={showingPaused ? "Pausado" : "Jogando agora"} subtitle={String(props.entries.length)}>
      {props.entries.map((entry) => {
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
            </div>
          </GameRow>
        );
      })}
    </GroupSection>
  );
}
