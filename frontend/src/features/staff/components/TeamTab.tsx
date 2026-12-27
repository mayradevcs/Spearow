import { useState } from "react";
import { Link } from "react-router";
import { Search } from "lucide-react";
import { buildProfilePath } from "../../../app/routes/paths";
import type { UserRole } from "../../../shared/lib/roles";
import { SEARCH_DEBOUNCE_MS, useDebouncedValue } from "../../../shared/lib/useDebouncedValue";
import { useStaffPeople, useStaffTeam, type StaffPersonDto } from "../api";
import { ROLE_COLOR } from "../labels";
import { PersonDialog } from "./PersonDialog";
import { StaffAvatar } from "./StaffAvatar";

const SECTIONS: [UserRole, string][] = [
  ["Admin", "Administradores"],
  ["Moderator", "Moderadores"],
  ["Contributor", "Contribuidores"],
];

export function TeamTab() {
  const [text, setText] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const term = useDebouncedValue(text.trim(), SEARCH_DEBOUNCE_MS);
  const team = useStaffTeam();
  const found = useStaffPeople("all", term, !!term);

  const row = (person: StaffPersonDto) => (
    <div key={person.username} className="flex items-center gap-2 py-2">
      <button type="button" onClick={() => { setOpen(person.username); setText(""); }} className="flex min-w-0 flex-1 items-center gap-3 text-left hover:brightness-150">
        <StaffAvatar username={person.username} avatarUrl={person.avatarUrl} color={ROLE_COLOR[person.role]} />
        <span className="min-w-0">
          <span className="block truncate font-bold text-white">@{person.username}</span>
          <span className="font-hud-mono block text-xs text-zinc-400">{person.gamesCount} jogos</span>
        </span>
      </button>
      <Link to={buildProfilePath(person.username)} className="hud-cut-sm font-hud-mono shrink-0 bg-white/[0.06] px-3 py-1.5 text-xs text-zinc-300 hover:bg-[#8B5CF6] hover:text-white">
        Ver perfil
      </Link>
    </div>
  );

  return (
    <div className="space-y-8">
      <div>
        <label className="hud-cut-sm flex items-center gap-2 bg-white/[0.06] px-3 py-2.5">
          <Search className="h-4 w-4 text-zinc-400" />
          <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Procurar jogador para dar um cargo" placeholder="Procurar jogador para dar um cargo..." className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none" />
        </label>
        {term && found.data && (
          <div className="bg-[#111622] px-3">
            {found.data.items.length ? found.data.items.map(row) : <p className="py-4 text-sm text-zinc-400">Ninguém com esse nome.</p>}
          </div>
        )}
      </div>

      {team.isError && <p role="alert" className="text-sm text-rose-300">Não foi possível carregar a equipe.</p>}
      {team.data && (
        <div className="grid gap-8 md:grid-cols-3">
          {SECTIONS.map(([role, title]) => {
            const people = team.data.filter((person) => person.role === role);
            return (
              <section key={role} className="space-y-2">
                <h2 className="linha-some font-hud-mono pb-2 text-sm uppercase tracking-wider text-white">
                  <span className="border-l-4 pl-3" style={{ borderColor: ROLE_COLOR[role] }}>{title}</span> <span className="text-zinc-500">{people.length}</span>
                </h2>
                {people.length ? people.map(row) : <p className="py-2 text-sm text-zinc-500">Ninguém ainda.</p>}
              </section>
            );
          })}
        </div>
      )}

      {open && <PersonDialog key={open} username={open} allowRoleChange onClose={() => setOpen(null)} />}
    </div>
  );
}
