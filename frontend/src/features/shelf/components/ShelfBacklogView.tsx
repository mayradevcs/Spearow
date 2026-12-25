import { useState } from "react";
import { Play } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { formatUnreleasedTag } from "../../../shared/constants/shelfStatus";
import {
  getEntryTimeToBeatMinutes,
  MEDIUM_CAMPAIGN_HOURS,
  SHORT_CAMPAIGN_HOURS,
} from "../lib/shelfClassifiers";
import { buildShelfCardViewModel } from "./shelfCardHelpers";
import {
  FilterTabs,
  GameRow,
  GroupSection,
  ShelfTable,
  TimeColumns,
  type ShelfViewProps,
} from "./shelfViewParts";

const hours = (e: ShelfEntryDto) => (getEntryTimeToBeatMinutes(e) ?? 0) / 60;

const GROUPS: { title: string; subtitle: string; color: string; matches: (e: ShelfEntryDto) => boolean }[] = [
  { title: "Curtos", subtitle: `até ${SHORT_CAMPAIGN_HOURS}h`, color: "text-[#6EE7B7]", matches: (e) => !e.isUnreleased && hours(e) > 0 && hours(e) <= SHORT_CAMPAIGN_HOURS },
  { title: "Médios", subtitle: `${SHORT_CAMPAIGN_HOURS}h a ${MEDIUM_CAMPAIGN_HOURS}h`, color: "text-[#7DD3FC]", matches: (e) => !e.isUnreleased && hours(e) > SHORT_CAMPAIGN_HOURS && hours(e) <= MEDIUM_CAMPAIGN_HOURS },
  { title: "Longos", subtitle: `mais de ${MEDIUM_CAMPAIGN_HOURS}h`, color: "text-[#C4B5FD]", matches: (e) => !e.isUnreleased && hours(e) > MEDIUM_CAMPAIGN_HOURS },
  { title: "Espera", subtitle: "ainda não saiu", color: "text-[#FCD34D]", matches: (e) => Boolean(e.isUnreleased) },
  { title: "?", subtitle: "sem estimativa", color: "text-zinc-300", matches: (e) => !e.isUnreleased && hours(e) === 0 },
];

const platformsLine = (e: ShelfEntryDto) => buildShelfCardViewModel(e).wantToPlayPlatforms.join(" · ");

/** Os tempos em colunas; sem eles, a data de lançamento ou o aviso. */
function renderTime(entry: ShelfEntryDto) {
  const estimates = entry.isUnreleased ? [] : buildShelfCardViewModel(entry).estimates;
  if (estimates.length) return <TimeColumns estimates={estimates} />;
  return (
    <p className="font-hud-mono text-xs text-zinc-300">
      {entry.isUnreleased
        ? formatUnreleasedTag(entry.releaseYear, entry.firstReleaseDate)
        : "Sem estimativa de tempo"}
    </p>
  );
}

export function ShelfBacklogView({
  asList,
  onStart,
  ...props
}: ShelfViewProps & { asList: boolean; onStart: (entry: ShelfEntryDto) => void }) {
  const [duration, setDuration] = useState<string | null>(null);
  const groups = GROUPS.map((group) => ({ ...group, entries: props.entries.filter(group.matches) })).filter(
    (group) => group.entries.length
  );
  // Um filtro da estante pode esvaziar a faixa escolhida; aí volta para "Todos".
  const selected = groups.some((group) => group.title === duration) ? duration : null;
  const visible = groups.filter((group) => !selected || group.title === selected);

  const startButton = (entry: ShelfEntryDto) =>
    !entry.isUnreleased && (
      <button
        type="button"
        onClick={() => onStart(entry)}
        className="hud-cut-sm inline-flex items-center gap-1 border border-[#38BDF8]/45 bg-[#38BDF8]/15 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#38BDF8]/25"
      >
        <Play className="h-3 w-3 fill-current text-[#38BDF8]" />
        Começar
      </button>
    );

  return (
    <div className="space-y-2">
      <FilterTabs
        label="Filtrar por duração"
        value={selected}
        onChange={setDuration}
        options={[
          { value: null, text: "Todos", color: "text-white", total: props.entries.length },
          ...groups.map((group) => ({
            value: group.title,
            text: group.title === "?" ? "Sem estimativa" : group.title,
            color: group.color,
            total: group.entries.length,
          })),
        ]}
      />
      {asList ? (
        <div className="pt-3">
          <ShelfTable
            {...props}
            columns="md:grid-cols-[2.75rem_minmax(0,3fr)_minmax(0,2fr)_minmax(0,2fr)_7rem]"
            headings={["Plataforma", "Tempo", ""]}
            groups={visible}
            renderCells={(entry) => (
              <>
                <p className="font-hud-mono text-xs text-zinc-100">{platformsLine(entry)}</p>
                {renderTime(entry)}
                <div>{startButton(entry)}</div>
              </>
            )}
          />
        </div>
      ) : (
        visible.map((group) => (
          <GroupSection key={group.title} title={group.title} subtitle={group.subtitle}>
            {group.entries.map((entry) => (
              <GameRow key={entry.id} {...props} entry={entry}>
                <p className="font-hud-mono mb-2 mt-2.5 text-xs text-zinc-100">{platformsLine(entry)}</p>
                {renderTime(entry)}
                <div className="mt-2">{startButton(entry)}</div>
              </GameRow>
            ))}
          </GroupSection>
        ))
      )}
    </div>
  );
}
