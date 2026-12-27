import type { ReactNode } from "react";
import { formatAccountDateTimePtBr } from "../../../shared/lib/formatters";
import { useStaffOverview, useSuggestions, type PeopleFilter } from "../api";
import { groupByGame } from "../lib/groupBy";
import { authorName } from "../labels";

interface OverviewTabProps {
  onOpen: (tab: "pessoas" | "equipe" | "aprovacoes", filter?: PeopleFilter) => void;
}

function Section({ title, side, children }: { title: string; side?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0 space-y-4">
      <header className="linha-some flex flex-wrap items-baseline justify-between gap-2 pb-2">
        <h2 className="font-hud-mono border-l-4 border-[#8B5CF6] pl-3 text-base font-medium uppercase tracking-wider text-white">{title}</h2>
        {side}
      </header>
      {children}
    </section>
  );
}

export function OverviewTab({ onOpen }: OverviewTabProps) {
  const { data, isError } = useStaffOverview();
  const pending = useSuggestions(false);
  if (!data) {
    return <p role="status" className="text-sm text-zinc-400">{isError ? "Não foi possível carregar." : "Carregando..."}</p>;
  }

  const numbers = [
    [data.accounts, "contas", "text-white", () => onOpen("pessoas", "all")],
    [data.activeThisWeek, "ativas na semana", "text-[#34D399]", () => onOpen("pessoas", "active")],
    [pending.data?.length ?? 0, "sugestões esperando", "text-[#C4B5FD]", () => onOpen("aprovacoes")],
    [data.activeSanctions, "punições ativas", "text-amber-400", () => onOpen("pessoas", "punished")],
    [data.staffCount, "na equipe", "text-[#38BDF8]", () => onOpen("equipe")],
  ] as const;

  return (
    <div className="space-y-10">
      <div className="font-hud-mono flex flex-wrap justify-between gap-6">
        {numbers.map(([value, label, color, open]) => (
          <button key={label} type="button" onClick={open} className="group text-left">
            <span className={`block text-4xl font-bold group-hover:brightness-150 ${color}`}>{value}</span>
            <span className="block text-xs uppercase tracking-wider text-zinc-400 group-hover:text-white">{label} →</span>
          </button>
        ))}
      </div>

      <Section
        title="Esperando aprovação"
        side={<button type="button" onClick={() => onOpen("aprovacoes")} className="font-hud-mono text-xs uppercase tracking-wider text-zinc-400 hover:text-white">Ver todas →</button>}
      >
        {pending.data?.length ? (
          <ul className="flex gap-4 overflow-x-auto pb-1">
            {groupByGame(pending.data).map(([first, ...others]) => (
              <li key={first!.id} className="w-28 shrink-0">
                <button type="button" onClick={() => onOpen("aprovacoes")} className="group w-full text-left">
                  <img src={first!.gameCoverUrl} alt="" className="aspect-[3/4] w-full rounded-md object-cover group-hover:brightness-125 [clip-path:polygon(0_0,calc(100%-10px)_0,100%_10px,100%_100%,10px_100%,0_calc(100%-10px))]" />
                  <span className="mt-2 block truncate text-sm font-semibold text-white">{first!.gameTitle}</span>
                  <span className="font-hud-mono block truncate text-xs text-zinc-400">{others.length ? `${others.length + 1} mudanças` : `@${first!.authorUsername}`}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-zinc-400">Nada na fila.</p>
        )}
      </Section>

      <Section
        title="Observações da equipe"
        side={<button type="button" onClick={() => onOpen("pessoas", "noted")} className="font-hud-mono text-xs uppercase tracking-wider text-zinc-400 hover:text-white">Ver pessoas →</button>}
      >
        {data.notes.length ? (
          <ul className="linhas-somem text-sm">
            {data.notes.map((note) => (
              <li key={note.id} className="py-3">
                <p className="break-words text-zinc-200"><b className="text-white">@{note.username}</b> · {note.text}</p>
                <p className="font-hud-mono text-xs text-zinc-500">anotado por {authorName(note.authorUsername)} em {formatAccountDateTimePtBr(note.createdAtUtc)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-zinc-400">Nada anotado ainda.</p>
        )}
      </Section>

      <Section title="Últimas ações da equipe">
        {data.actions.length ? (
          <ul className="linhas-somem text-sm text-zinc-300">
            {data.actions.map((line, index) => <li key={index} className="py-3">{line}</li>)}
          </ul>
        ) : (
          <p className="text-sm text-zinc-400">Nenhuma ação ainda.</p>
        )}
      </Section>
    </div>
  );
}
