import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { CampaignRun } from "../../../shared/api/types";
import { DlcSummary } from "../../../shared/dlc/DlcViews";
import { SaveSlotsTimeline, type SaveSlotsTimelineProps } from "./SaveSlotsTimeline";

interface RunDiaryProps extends Omit<SaveSlotsTimelineProps, "collapsePrevious"> {
  run: CampaignRun;
  runNumber: number;
}

/** O save mais recente da run; o resto abre numa janela própria. */
export function RunDiary({ run, runNumber, ...timeline }: RunDiaryProps) {
  const { entry, displayedSlots } = timeline;
  return (
    <div className="mt-3 space-y-2">
      <SaveSlotsTimeline
        {...timeline}
        displayedSlots={[...displayedSlots].sort((a, b) => b.slotNumber - a.slotNumber).slice(0, 1)}
      />
      {displayedSlots.length > 1 && (
        <Dialog.Root>
          <Dialog.Trigger className="font-hud-mono text-[11px] text-[#38BDF8] hover:underline">
            Abrir diário completo · {displayedSlots.length} saves
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80" />
            <Dialog.Content
              aria-describedby={undefined}
              className="janela-ficha hud-chamfered fixed left-1/2 top-[6vh] z-50 max-h-[88vh] w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2 overflow-y-auto border border-white/10 bg-[#111622] p-5 focus:outline-none"
            >
              <div className="flex items-start gap-4 border-b border-white/10 pb-4">
                <img src={entry.coverUrl} alt="" className="aspect-[3/4] w-16 object-cover" />
                <div className="min-w-0 flex-1">
                  <Dialog.Title className="text-lg font-bold text-white">{entry.title}</Dialog.Title>
                  <p className="font-hud-mono mt-1 text-xs text-zinc-300">
                    Run #{runNumber} · {run.platform} {run.completedYear}
                  </p>
                </div>
                <Dialog.Close aria-label="Fechar diário" className="text-zinc-400 hover:text-white">
                  <X className="h-5 w-5" />
                </Dialog.Close>
              </div>
              <DlcSummary runId={run.id} />
              <div className="mt-4">
                <SaveSlotsTimeline {...timeline} />
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </div>
  );
}
