import { useState } from "react";
import { useSearchParams } from "react-router";
import { Eye, Search } from "lucide-react";
import { SEARCH_DEBOUNCE_MS, useDebouncedValue } from "../../../shared/lib/useDebouncedValue";
import { formatAccountDateTimePtBr } from "../../../shared/lib/formatters";
import { useLiftBan, useStaffPeople, type PeopleFilter, type StaffPersonDto } from "../api";
import { ROLE_COLOR, ROLE_LABEL, SANCTION_BG, SANCTION_LABEL } from "../labels";
import { PersonDialog } from "./PersonDialog";
import { StaffAvatar } from "./StaffAvatar";

const FILTERS: [PeopleFilter, string][] = [
  ["all", "Todas"],
  ["active", "Ativas na semana"],
  ["punished", "Punidas"],
  ["silenced", "Silenciadas"],
  ["blocked", "Bloqueadas"],
  ["banned", "Banidas"],
  ["noted", "Com observação"],
];

export function PeopleTab({ isOwner }: { isOwner: boolean }) {
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const filter = FILTERS.find(([id]) => id === params.get("filtro"))?.[0] ?? "all";
  const search = useDebouncedValue(text.trim(), SEARCH_DEBOUNCE_MS);
  const { data, isError } = useStaffPeople(filter, search);
  const liftBan = useLiftBan();

  return (
    <div className="space-y-4">
      <label className="hud-cut-sm flex items-center gap-2 bg-white/[0.06] px-3 py-2.5">
        <Search className="h-4 w-4 text-zinc-400" />
        <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Procurar por nome" placeholder="Procurar por nome..." className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none" />
      </label>

      <div role="group" aria-label="Filtro" className="font-hud-mono flex flex-wrap gap-1">
        {FILTERS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={id === filter} onClick={() => setParams({ aba: "pessoas", filtro: id })} className={`hud-cut-sm h-8 px-3 text-xs ${id === filter ? "bg-[#8B5CF6] font-semibold text-white" : "bg-white/[0.05] text-zinc-400 hover:text-white"}`}>
            {label} {data?.counts[id]}
          </button>
        ))}
      </div>

      {isError && <p role="alert" className="text-sm text-rose-300">Não foi possível carregar as pessoas.</p>}
      {liftBan.error && <p role="alert" className="text-sm text-rose-300">{liftBan.error.message}</p>}
      <ul>
        {data?.items.map((person) => (
          <li key={person.sanction?.id ?? person.username} className="linha-some">
            {person.accountDeleted ? (
              <div className="flex items-center gap-4 py-3">
                <PersonRow person={person} />
                {isOwner && person.sanction && (
                  <button type="button" disabled={liftBan.isPending} onClick={() => liftBan.mutate(person.sanction!.id)} className="hud-cut-sm font-hud-mono h-9 shrink-0 bg-emerald-400/15 px-3 text-xs text-emerald-300 hover:bg-emerald-400/30">
                    Liberar e-mail
                  </button>
                )}
              </div>
            ) : (
              <button type="button" onClick={() => setOpen(person.username)} className="flex w-full items-center gap-4 py-3 text-left hover:brightness-150">
                <PersonRow person={person} />
              </button>
            )}
          </li>
        ))}
        {data?.items.length === 0 && <li className="py-12 text-center text-sm text-zinc-400">Ninguém aqui.</li>}
      </ul>

      {open && <PersonDialog key={open} username={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function PersonRow({ person }: { person: StaffPersonDto }) {
  const { sanction, role } = person;
  return (
    <>
      <StaffAvatar username={person.username} avatarUrl={person.avatarUrl} color={person.accountDeleted ? "#52525B" : ROLE_COLOR[role]} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 font-bold text-white">
          @{person.username}
          {!person.accountDeleted && <span className="font-hud-mono text-xs font-normal" style={{ color: ROLE_COLOR[role] }}>{ROLE_LABEL[role]}</span>}
          {person.hasNotes && <Eye aria-label="Tem observação" className="h-4 w-4 text-[#38BDF8]" />}
          {sanction && <span className={`hud-cut-sm font-hud-mono px-2 py-0.5 text-[0.6875rem] uppercase tracking-wider text-[#14100A] ${SANCTION_BG[sanction.kind]}`}>{SANCTION_LABEL[sanction.kind]}</span>}
          {sanction?.endsAtUtc && <span className="font-hud-mono text-xs font-normal text-zinc-400">até {formatAccountDateTimePtBr(sanction.endsAtUtc)}</span>}
        </span>
        <span className="block truncate text-sm text-zinc-400">
          {sanction ? `${sanction.reason} · por @${sanction.actorUsername}` : `${person.gamesCount} jogos`}
        </span>
      </span>
    </>
  );
}
