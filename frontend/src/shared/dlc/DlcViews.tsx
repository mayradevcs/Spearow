import { Calendar, Gamepad2 } from "lucide-react";
import type { CampaignRun, ShelfStatusSlug } from "../api/types";
import { SHELF_STATUS_LABELS } from "../constants/shelfStatus";
import { ShelfFilterDropdown } from "../ui/ShelfFilterDropdown";
import { useDlcMarks, useGameDlcs, useRemoveDlcMark, useSaveDlcMark, type Dlc } from "./dlcApi";
import { completedDlcs } from "./dlcEntries";

const STATUSES: ShelfStatusSlug[] = ["quero-jogar", "jogando-agora", "pausados", "finalizados"];
const CURRENT_YEAR = new Date().getFullYear();

/** Escolhas ainda não salvas, por DLC. `null` tira a marcação. */
export type DlcDraft = Record<number, { status: ShelfStatusSlug; completedYear: number | null } | null>;

interface Editing {
  draft: DlcDraft;
  onDraftChange: (draft: DlcDraft) => void;
}

function DlcRow({ dlc, run, editing }: { dlc: Dlc; run?: CampaignRun; editing?: Editing }) {
  const saved = useDlcMarks().find((item) => item.runId === run?.id && item.igdbId === dlc.igdbId);
  const save = useSaveDlcMark();
  const remove = useRemoveDlcMark();
  const drafted = editing?.draft[dlc.igdbId];
  const mark = drafted === undefined ? saved : (drafted ?? undefined);
  // Dentro de um formulário a escolha espera o "Salvar"; fora dele grava na hora.
  const choose = (next: DlcDraft[number]) => {
    if (!run) return;
    if (editing) editing.onDraftChange({ ...editing.draft, [dlc.igdbId]: next });
    else if (next) save.mutate({ runId: run.id, igdbId: dlc.igdbId, ...next });
    else if (saved) remove.mutate({ runId: run.id, igdbId: dlc.igdbId });
  };
  // Com o jogo base na fila, a DLC só pode entrar na fila também.
  const statuses = run?.status === "quero-jogar" ? STATUSES.slice(0, 1) : STATUSES;
  const firstYear = Math.min(dlc.releaseYear ?? CURRENT_YEAR, CURRENT_YEAR);
  const years = Array.from({ length: CURRENT_YEAR - firstYear + 1 }, (_, i) => String(CURRENT_YEAR - i));
  const failed = save.error ?? remove.error;

  return (
    <li className="py-1">
      <div className="flex items-center justify-between gap-2">
        <p className="font-hud-mono min-w-0 break-words text-xs text-zinc-100">
          {dlc.name} <span className="text-zinc-500">{dlc.releaseYear}</span>
        </p>
        {run && (
          <div className="flex shrink-0 items-center gap-1.5">
            {mark?.status === "finalizados" && (
              <ShelfFilterDropdown
                label={`Ano em que zerou ${dlc.name}`}
                activeLabel={mark.completedYear ? String(mark.completedYear) : "Ano"}
                value={mark.completedYear ? String(mark.completedYear) : "all"}
                icon={Calendar}
                allLabel="Sem ano"
                align="right"
                options={years.map((value) => ({ value, label: value }))}
                onChange={(year) =>
                  choose({ status: "finalizados", completedYear: year === "all" ? null : Number(year) })
                }
              />
            )}
            <ShelfFilterDropdown
              label={`Status de ${dlc.name}`}
              activeLabel={mark ? SHELF_STATUS_LABELS[mark.status] : "Marcar"}
              value={mark?.status ?? "all"}
              icon={Gamepad2}
              allLabel="Não joguei"
              align="right"
              options={statuses.map((value) => ({ value, label: SHELF_STATUS_LABELS[value] }))}
              onChange={(status) =>
                choose(
                  status === "all"
                    ? null
                    : { status: status as ShelfStatusSlug, completedYear: status === "finalizados" ? CURRENT_YEAR : null }
                )
              }
            />
          </div>
        )}
      </div>
      {failed && <p role="alert" className="text-xs text-rose-400">{failed.message}</p>}
    </li>
  );
}

/** "+2 DLC" ao lado da run que zerou expansões. */
export function DlcBadge({ runId, className = "" }: { runId: string; className?: string }) {
  const done = completedDlcs(useDlcMarks(), runId);
  if (!done.length) return null;
  return (
    <span className={`whitespace-nowrap text-[#C4B5FD] ${className}`} title={done.map((dlc) => dlc.name).join(", ")}>
      +{done.length} DLC
    </span>
  );
}

/**
 * As DLCs do jogo. Sem `run`, é só a lista (jogo fora da estante).
 */
export function DlcList({ igdbId, run, editing }: { igdbId?: number; run?: CampaignRun; editing?: Editing }) {
  const dlcs = useGameDlcs(igdbId);
  if (!dlcs.length) return null;
  return (
    <div className="mt-2">
      <p className="font-hud-mono text-[11px] uppercase tracking-wider text-[#C4B5FD]">Expansões</p>
      {!run && <p className="mt-1 text-xs text-zinc-400">Adicione o jogo à estante para marcar uma expansão.</p>}
      <ul className="linhas-somem mt-1 [&>li:last-child]:bg-none!">
        {dlcs.map((dlc) => (
          <DlcRow key={dlc.igdbId} dlc={dlc} run={run} editing={editing} />
        ))}
      </ul>
    </div>
  );
}

/** Só leitura, na gaveta: o que foi marcado na run. */
export function DlcSummary({ runId }: { runId: string }) {
  const marks = useDlcMarks().filter((mark) => mark.runId === runId);
  if (!marks.length) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
      {marks.map((mark) => (
        <li key={mark.igdbId} className="flex items-center gap-2.5">
          {mark.coverUrl && <img src={mark.coverUrl} alt="" className="aspect-[3/4] w-8 shrink-0 object-cover" />}
          <div className="min-w-0">
            <p className="break-words text-xs text-white">{mark.name}</p>
            <p className="font-hud-mono text-[11px] text-[#C4B5FD]">
              DLC ·{" "}
              {mark.status === "finalizados"
                ? `Zerada${mark.completedYear ? ` em ${mark.completedYear}` : ""}`
                : SHELF_STATUS_LABELS[mark.status]}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
