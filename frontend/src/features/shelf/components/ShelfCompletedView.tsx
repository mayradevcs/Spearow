import { useState } from "react";
import { Calendar } from "lucide-react";
import type { CompletionTier, ShelfEntryDto } from "../../../shared/api/types";
import {
  COMPLETED_TIER_LABEL,
  COMPLETION_TIER_TEXT_CLASS,
} from "../../../shared/constants/shelfStatus";
import { DlcBadge } from "../../../shared/dlc/DlcViews";
import { resolveCompletedRuns } from "../../../shared/lib/campaignRuns";
import { ShelfCardCoverButton } from "./ShelfCardParts";
import { ShelfFilterDropdown } from "../../../shared/ui/ShelfFilterDropdown";
import { getEntryMetaLine } from "./shelfCardHelpers";
import {
  FilterTabs,
  GameRow,
  GroupBand,
  GroupSection,
  RunRows,
  SelectCheckbox,
  startedRuns,
  type ShelfViewProps,
} from "./shelfViewParts";

const TIERS = ["MainStory", "Explorer", "Platinum"] as const;
const COLUMNS = "md:grid-cols-[2.75rem_minmax(0,3fr)_4rem_minmax(0,7rem)_11rem_minmax(0,2fr)]";

type Run = ReturnType<typeof resolveCompletedRuns>[number];
type Row = { entry: ShelfEntryDto; run: Run };

function otherRuns(entry: ShelfEntryDto, current: Run) {
  const others = startedRuns(entry)
    .map((run, index) => ({ run, number: index + 1 }))
    .filter(({ run }) => run.id !== current.id)
    .map(({ run, number }) => `#${number} ${run.completionTier === "None" ? "em aberto" : (run.completedYear ?? "s/ano")} ${run.platform}`);
  const hidden = others.length - 2;
  return [...others.slice(-2), ...(hidden > 0 ? [`+${hidden}`] : [])].join(" · ");
}

function Timeline({
  years,
  rowsOf,
  ...props
}: Omit<ShelfViewProps, "entries"> & { years: number[]; rowsOf: (year: number) => Row[] }) {
  return (
    <div className="hud-panel rounded-lg">
      <div className={`font-hud-mono hidden gap-x-4 px-4 py-2 text-[0.625rem] uppercase tracking-widest text-zinc-400 md:grid ${COLUMNS}`}>
        <span className="col-span-2">Jogo</span>
        <span>Run</span>
        <span>Plataforma</span>
        <span>Como zerou</span>
        <span>Outras runs</span>
      </div>
      {years.map((year) => (
        <section key={year}>
          <GroupBand title={year || "s/ano"} subtitle={`${rowsOf(year).length} ${rowsOf(year).length === 1 ? "run" : "runs"}`} />
          {rowsOf(year).map(({ entry, run }) => (
            <div
              key={run.id}
              className={`grid grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-x-4 gap-y-1 border-b border-white/[0.06] px-4 py-2 last:border-b-0 hover:bg-white/[0.03] ${COLUMNS}`}
            >
              <ShelfCardCoverButton
                entry={entry}
                onOpenCampaignDrawer={props.onOpen}
                className="row-span-2 aspect-[3/4] w-11 self-start overflow-hidden rounded border border-white/10 md:row-span-1"
              />
              <div className="flex min-w-0 items-center gap-2">
                <SelectCheckbox entry={entry} {...props} />
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => props.onOpen(entry)}
                    className="block max-w-full truncate text-left text-sm font-semibold text-zinc-100 hover:text-[#D8B4FE]"
                  >
                    {entry.title}
                  </button>
                  <p className="truncate text-xs text-slate-300">{getEntryMetaLine(entry)}</p>
                </div>
              </div>
              <div className="font-hud-mono col-start-2 flex flex-wrap items-center gap-x-3 text-xs md:contents">
                <span className="text-[#38BDF8]">Run #{startedRuns(entry).findIndex((r) => r.id === run.id) + 1}</span>
                <span className="text-zinc-200">{run.platform}</span>
                <span className={COMPLETION_TIER_TEXT_CLASS[run.completionTier]}>
                  {COMPLETED_TIER_LABEL[run.completionTier]}
                </span>
                <span className="flex flex-wrap gap-x-3 text-zinc-300 max-md:w-full max-md:empty:hidden">
                  {otherRuns(entry, run)}
                  <DlcBadge runId={run.id} />
                </span>
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

export function ShelfCompletedView({ asList, ...props }: ShelfViewProps & { asList: boolean }) {
  const [tier, setTier] = useState<CompletionTier | null>(null);
  const [selectedYear, setSelectedYear] = useState("all");

  const allRows: Row[] = props.entries.flatMap((entry) => resolveCompletedRuns(entry).map((run) => ({ entry, run })));
  const tierRows = allRows.filter((row) => !tier || row.run.completionTier === tier);
  const yearRows = allRows.filter((row) => selectedYear === "all" || String(row.run.completedYear ?? 0) === selectedYear);
  const visible = tierRows.filter((row) => yearRows.includes(row));
  const yearsOf = (rows: Row[]) => [...new Set(rows.map((row) => row.run.completedYear ?? 0))].sort((a, b) => b - a);
  const countGames = (rows: Row[]) => new Set(rows.map((row) => row.entry.id)).size;
  const rowsOf = (year: number) => visible.filter((row) => (row.run.completedYear ?? 0) === year);

  const tierOptions: { value: CompletionTier | null; text: string; color: string; total: number }[] = [
    { value: null, text: "Todos", color: "text-white", total: countGames(yearRows) },
    ...TIERS.map((value) => ({
      value,
      text: COMPLETED_TIER_LABEL[value],
      color: COMPLETION_TIER_TEXT_CLASS[value],
      total: countGames(yearRows.filter((row) => row.run.completionTier === value)),
    })),
  ];

  return (
    <div className="space-y-2">
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <FilterTabs label="Filtrar por como zerou" options={tierOptions} value={tier} onChange={setTier} />
        <div className="flex items-center gap-3">
          <p className="font-hud-mono text-xs text-zinc-400">
            {visible.length} runs · {visible.filter((row) => row.run.isReplay).length} replays
          </p>
          <ShelfFilterDropdown
            label="Ano em que zerou"
            activeLabel={selectedYear === "all" ? "Todos os anos" : selectedYear === "0" ? "s/ano" : selectedYear}
            value={selectedYear}
            icon={Calendar}
            allLabel="Todos os anos"
            align="right"
            options={yearsOf(tierRows).map((year) => ({
              value: String(year),
              label: year ? String(year) : "s/ano",
              count: tierRows.filter((row) => (row.run.completedYear ?? 0) === year).length,
            }))}
            onChange={setSelectedYear}
          />
        </div>
      </div>

      {asList ? (
        <div className="pt-3">
          <Timeline {...props} years={yearsOf(visible)} rowsOf={rowsOf} />
        </div>
      ) : (
        yearsOf(visible).map((year) => {
          const rows = rowsOf(year);
          return (
            <GroupSection key={year} title={year || "s/ano"} subtitle={`${rows.length} ${rows.length === 1 ? "zerada" : "zeradas"}`}>
              {props.entries
                .filter((entry) => rows.some((row) => row.entry.id === entry.id))
                .map((entry) => (
                  <GameRow key={entry.id} {...props} entry={entry}>
                    <RunRows entry={entry} />
                  </GameRow>
                ))}
            </GroupSection>
          );
        })
      )}
    </div>
  );
}
