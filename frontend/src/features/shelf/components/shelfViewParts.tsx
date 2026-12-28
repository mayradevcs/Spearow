import { useState, type ReactNode } from "react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import {
  COMPLETED_TIER_LABEL,
  COMPLETION_TIER_TEXT_CLASS,
} from "../../../shared/constants/shelfStatus";
import { DlcBadge } from "../../../shared/dlc/DlcViews";
import type { ShelfEntryWithDlc } from "../../../shared/dlc/dlcEntries";
import { PlatformIcon } from "../../../shared/ui/PlatformIcon";
import { ShelfCardCoverButton } from "./ShelfCardParts";
import { getEntryMetaLine, type TimeColumn } from "./shelfCardHelpers";
import { porAno } from "../../../shared/lib/porAno";

export interface ShelfViewProps {
  entries: ShelfEntryDto[];
  isSelecting: boolean;
  selectedIds: string[];
  onToggleSelect: (gameId: string) => void;
  onOpen: (entry: ShelfEntryDto) => void;
}

const OPEN_RUN_LABEL: Record<string, string> = {
  "jogando-agora": "Jogando",
  pausados: "Pausado",
};

export const startedRuns = (entry: ShelfEntryDto) =>
  (entry.runs ?? []).filter((run) => run.status !== "quero-jogar").sort(porAno);

const RUNS_A_VISTA = 3;

export function SelectCheckbox({
  entry,
  isSelecting,
  selectedIds,
  onToggleSelect,
  className = "",
}: Omit<ShelfViewProps, "entries" | "onOpen"> & { entry: ShelfEntryDto; className?: string }) {
  if (!isSelecting) return null;
  return (
    <input
      type="checkbox"
      aria-label={`Selecionar ${entry.title}`}
      checked={selectedIds.includes(entry.gameId)}
      onChange={() => onToggleSelect(entry.gameId)}
      className={`h-4 w-4 shrink-0 accent-[#8B5CF6] ${className}`}
    />
  );
}

export function RunRows({ entry }: { entry: ShelfEntryDto }) {
  const [showAll, setShowAll] = useState(false);
  const runs = startedRuns(entry);
  if (!runs.length) return null;
  const latest = runs.slice(-RUNS_A_VISTA);
  const hidden = runs.length - latest.length;
  return (
    <div className="linhas-somem font-hud-mono mt-2.5 pt-px text-xs">
      {[...runs].reverse().map((run) => {
        if (!showAll && !latest.includes(run)) return null;
        const index = runs.indexOf(run);
        const isCompleted = run.completionTier !== "None";
        const color = isCompleted
          ? COMPLETION_TIER_TEXT_CLASS[run.completionTier]
          : run.status === "pausados"
            ? "text-[#FBBF24]"
            : "text-[#6EE7B7]";
        return (
          <div
            key={run.id}
            className="grid grid-cols-[3.25rem_2.5rem_minmax(0,6rem)_minmax(0,1fr)] items-center gap-x-2 py-1.5 sm:grid-cols-[3.25rem_2.5rem_minmax(0,7.5rem)_minmax(0,1fr)]"
          >
            <span className="text-[#38BDF8]">Run #{index + 1}</span>
            <span className="font-medium tabular-nums text-white">
              {isCompleted ? (run.completedYear ?? "s/ano") : "agora"}
            </span>
            <span className="flex min-w-0 items-center gap-1.5 text-zinc-100">
              <PlatformIcon platform={run.platform} className="h-4 w-4 shrink-0 text-zinc-400" />
              <span className="break-words">{run.platform}</span>
            </span>
            <span className={`min-w-0 ${color}`}>
              {isCompleted
                ? COMPLETED_TIER_LABEL[run.completionTier]
                : (OPEN_RUN_LABEL[run.status] ?? "Em andamento")}
              <DlcBadge runId={run.id} className="ml-2" />
            </span>
          </div>
        );
      })}
      {hidden > 0 && (
        <button type="button" onClick={() => setShowAll(!showAll)} className="py-1.5 text-[#38BDF8] hover:underline">
          {showAll ? "Mostrar menos" : `+ ${hidden} ${hidden === 1 ? "run" : "runs"}`}
        </button>
      )}
    </div>
  );
}

export function GameRow({
  entry,
  children,
  ...selection
}: Omit<ShelfViewProps, "entries"> & { entry: ShelfEntryDto; children?: ReactNode }) {
  const { dlc } = entry as ShelfEntryWithDlc;
  const meta = dlc
    ? [`DLC de ${dlc.baseTitle}`, entry.genres?.[0], entry.releaseYear > 0 ? entry.releaseYear : null].filter(Boolean).join(" · ")
    : [getEntryMetaLine(entry), entry.releaseYear > 0 ? entry.releaseYear : null].filter(Boolean).join(" · ");
  return (
    <article data-testid={`shelf-card-${entry.id}`} className="flex min-w-0 gap-4">
      <SelectCheckbox entry={entry} {...selection} className="mt-1" />
      <ShelfCardCoverButton
        entry={entry}
        onOpenCampaignDrawer={selection.onOpen}
        className="aspect-[3/4] w-20 shrink-0 sm:w-28 self-start overflow-hidden rounded-md border border-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
      />
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => selection.onOpen(entry)}
          className={`block max-w-full text-left text-base font-semibold text-white hover:text-[#D8B4FE] ${dlc ? "break-words" : "truncate"}`}
        >
          {entry.title}
        </button>
        <p className="truncate text-[0.8125rem] text-slate-300" title={meta}>
          {meta}
        </p>
        {children}
      </div>
    </article>
  );
}

export function GroupSection({
  title,
  subtitle,
  children,
}: {
  title: ReactNode;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 pt-7">
      <div className="linha-some pb-1.5">
        <h2 className="font-hud-mono flex items-baseline gap-3 border-l-4 border-[#8B5CF6] pl-3 text-base font-medium text-white">
          {title}
          <span className="text-xs font-normal text-[#C4B5FD]">{subtitle}</span>
        </h2>
      </div>
      <div className="grid min-w-0 grid-cols-[repeat(auto-fill,minmax(min(100%,32rem),1fr))] content-start gap-x-6 gap-y-4">
        {children}
      </div>
    </section>
  );
}

export function FilterTabs<T extends string | null>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; text: string; color: string; total: number }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="font-hud-mono flex flex-wrap gap-x-6 gap-y-2">
      {options.map((option) => (
        <button
          key={option.text}
          type="button"
          aria-pressed={value === option.value}
          disabled={!option.total && value !== option.value}
          onClick={() => onChange(value === option.value ? options[0].value : option.value)}
          className={`inline-flex items-baseline gap-2 border-b-[3px] pb-1 text-xs font-medium uppercase tracking-wider disabled:opacity-40 ${option.color} ${
            value === option.value ? "border-current" : "border-transparent enabled:hover:border-white/30"
          }`}
        >
          {option.text}
          <span className="tabular-nums text-white">({option.total})</span>
        </button>
      ))}
    </div>
  );
}

export function GroupBand({ title, subtitle }: { title: ReactNode; subtitle: string }) {
  return (
    <h2 className="font-hud-mono border-y border-l-4 border-white/10 border-l-[#8B5CF6] bg-white/[0.03] px-4 py-2 text-base font-medium text-white">
      {title}
      <span className="ml-3 text-xs font-normal text-[#C4B5FD]">{subtitle}</span>
    </h2>
  );
}

export function ShelfTable({
  columns,
  headings,
  groups,
  renderCells,
  ...selection
}: Omit<ShelfViewProps, "entries"> & {
  columns: string;
  headings: string[];
  groups: { title: string; subtitle: string; entries: ShelfEntryDto[] }[];
  renderCells: (entry: ShelfEntryDto) => ReactNode;
}) {
  return (
    <div className="hud-panel rounded-lg">
      <div className={`font-hud-mono hidden gap-x-4 px-4 py-2 text-[0.625rem] uppercase tracking-widest text-zinc-400 md:grid ${columns}`}>
        <span className="col-span-2">Jogo</span>
        {headings.map((heading) => (
          <span key={heading}>{heading}</span>
        ))}
      </div>
      {groups.map((group) => (
        <section key={group.title}>
          {group.title && <GroupBand title={group.title} subtitle={group.subtitle} />}
          {group.entries.map((entry) => (
            <div
              key={entry.id}
              data-testid={`shelf-card-${entry.id}`}
              className={`grid grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-x-4 gap-y-1 border-b border-white/[0.06] px-4 py-2 last:border-b-0 hover:bg-white/[0.03] ${columns}`}
            >
              <ShelfCardCoverButton
                entry={entry}
                onOpenCampaignDrawer={selection.onOpen}
                className="row-span-2 aspect-[3/4] w-11 self-start overflow-hidden rounded border border-white/10 md:row-span-1"
              />
              <div className="flex min-w-0 items-center gap-2">
                <SelectCheckbox entry={entry} {...selection} />
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => selection.onOpen(entry)}
                    className="block max-w-full truncate text-left text-sm font-semibold text-zinc-100 hover:text-[#D8B4FE]"
                  >
                    {entry.title}
                  </button>
                  <p className="truncate text-xs text-slate-300">{getEntryMetaLine(entry)}</p>
                </div>
              </div>
              <div className="col-start-2 space-y-1 md:contents">{renderCells(entry)}</div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

export function TimeColumns({ played = null, estimates }: { played?: TimeColumn | null; estimates: TimeColumn[] }) {
  const columns = played ? [played, ...estimates] : estimates;
  if (columns.length === 0) return null;
  return (
    <dl className="font-hud-mono flex flex-wrap gap-x-7 gap-y-1">
      {columns.map((column) => (
        <div key={column.name}>
          <dt className="text-[0.6875rem] text-zinc-400">{column.name}</dt>
          <dd className={`text-sm ${column === played ? "text-white" : "text-zinc-200"}`}>{column.value}</dd>
        </div>
      ))}
    </dl>
  );
}
