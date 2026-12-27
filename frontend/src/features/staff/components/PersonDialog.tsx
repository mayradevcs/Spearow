import { useState, type CSSProperties, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "react-router";
import { buildProfilePath } from "../../../app/routes/paths";
import type { UserRole } from "../../../shared/lib/roles";
import { useModeration, useStaffPerson, type StaffPersonDetail } from "../api";
import { ROLE_COLOR, ROLE_LABEL, SANCTION_LABEL } from "../labels";
import { ModerationActions } from "./ModerationActions";
import { StaffAvatar } from "./StaffAvatar";
import { StaffNotes } from "./StaffNotes";

const ASSIGNABLE: UserRole[] = ["Player", "Contributor", "Moderator", "Admin"];

interface PersonDialogProps {
  username: string;
  /** Cargo só se muda na aba Equipe. */
  allowRoleChange?: boolean;
  onClose: () => void;
}

export function PersonDialog({ username, allowRoleChange, onClose }: PersonDialogProps) {
  const { data, isError } = useStaffPerson(username);

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80" />
        <Dialog.Content aria-describedby={undefined} className="janela-ficha fixed left-1/2 top-[max(2vh,calc(50%-19rem))] z-50 max-h-[96vh] w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 space-y-5 overflow-y-auto rounded-xl border border-white/10 bg-[#111622] p-6 focus:outline-none">
          {data ? (
            <PersonDetails detail={data} allowRoleChange={allowRoleChange} />
          ) : (
            <>
              <Dialog.Title className="text-xl font-bold text-white">@{username}</Dialog.Title>
              <p role="status" className="text-sm text-zinc-400">{isError ? "Não foi possível carregar." : "Carregando..."}</p>
              <Dialog.Close className="font-hud-mono text-xs text-zinc-400 hover:text-white">Fechar</Dialog.Close>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function PersonDetails({ detail, allowRoleChange }: { detail: StaffPersonDetail; allowRoleChange?: boolean }) {
  const { person } = detail;
  const { changeRole, clearContent } = useModeration(person.username);
  const [role, setRole] = useState(person.role);
  const [password, setPassword] = useState("");
  const changed = role !== person.role;
  const since = new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric" }).format(new Date(detail.createdAtUtc))
    .replace(". de ", " ");
  const removable = [
    ["avatar", "Foto", !!person.avatarUrl],
    ["displayName", "Nome", person.displayName.toLowerCase() !== person.username],
    ["bio", "Bio", !!detail.bio],
  ] as const;

  const confirm = (event: FormEvent) => {
    event.preventDefault();
    if (changed && password) changeRole.mutate({ role, password }, { onSuccess: () => setPassword("") });
  };

  return (
    <>
      <div className="flex items-center gap-4">
        <StaffAvatar username={person.username} avatarUrl={person.avatarUrl} color={ROLE_COLOR[person.role]} large />
        <div className="min-w-0">
          <Dialog.Title className="truncate text-2xl font-bold text-white">@{person.username}</Dialog.Title>
          <p className="font-hud-mono text-xs" style={{ color: ROLE_COLOR[person.role] }}>{ROLE_LABEL[person.role]}</p>
          <p className="truncate text-sm text-zinc-300">{person.displayName}</p>
          {detail.bio && <p className="break-words text-sm text-zinc-400">{detail.bio}</p>}
        </div>
      </div>

      <dl className="font-hud-mono grid grid-cols-4 gap-1 border-y border-white/10 py-4 text-center">
        {[[person.gamesCount, "jogos"], [detail.completedCount, "zerados"], [detail.friendsCount, "amigos"], [since, "membro desde"]].map(([value, label]) => (
          <div key={label}>
            <dd className="text-xl font-bold text-white">{value}</dd>
            <dt className="text-xs text-zinc-400">{label}</dt>
          </div>
        ))}
      </dl>
      <p className={`text-sm ${person.sanction ? "text-amber-300" : "text-zinc-400"}`}>
        {person.sanction ? `${SANCTION_LABEL[person.sanction.kind]}: ${person.sanction.reason}` : "Nenhuma punição ativa."}
      </p>

      <ModerationActions detail={detail} />

      {detail.canModerate && removable.some(([, , filled]) => filled) && (
        <div className="font-hud-mono flex flex-wrap items-center gap-1 text-xs">
          <span className="mr-2 text-[11px] uppercase tracking-wider text-zinc-400">Remover do perfil</span>
          {removable.filter(([, , filled]) => filled).map(([field, label]) => (
            <button key={field} type="button" disabled={clearContent.isPending} onClick={() => clearContent.mutate(field)} className="hud-cut-sm h-8 bg-white/[0.06] px-3 text-zinc-200 hover:bg-white/[0.14]">
              {label}
            </button>
          ))}
        </div>
      )}

      {detail.canModerate && <StaffNotes detail={detail} />}

      <form onSubmit={confirm} className="space-y-4">
        {allowRoleChange && detail.canChangeRole && (
          <div className="space-y-2">
            <p className="font-hud-mono text-[11px] uppercase tracking-wider text-zinc-400">Cargo</p>
            <div role="group" aria-label="Cargo" className="font-hud-mono grid grid-cols-4 gap-1">
              {ASSIGNABLE.map((option) => (
                <button key={option} type="button" aria-pressed={option === role} onClick={() => setRole(option)} className={`hud-cut-sm h-9 text-xs ${option === role ? "bg-[#8B5CF6] font-semibold text-white" : "bg-white/[0.05] text-zinc-400 hover:text-white"}`}>
                  {ROLE_LABEL[option]}
                </button>
              ))}
            </div>
          </div>
        )}
        {changeRole.error && <p role="alert" className="text-sm text-rose-300">{changeRole.error.message}</p>}
        <div className="flex flex-wrap items-center justify-end gap-4 border-t border-white/10 pt-4">
          <Link to={buildProfilePath(person.username)} className="font-hud-mono mr-auto text-xs text-[#C4B5FD] hover:text-white">Ver perfil →</Link>
          {changed && <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-label="Sua senha" placeholder="Sua senha para confirmar" className="min-w-0 flex-1 border-b border-white/25 bg-transparent py-1 text-sm text-white focus:border-[#8B5CF6] focus:outline-none" />}
          <Dialog.Close className="font-hud-mono text-xs text-zinc-400 hover:text-white">Fechar</Dialog.Close>
          {changed && (
            <button type="submit" disabled={!password || changeRole.isPending} style={{ "--cor": "#C4B5FD" } as CSSProperties} className="botao-principal font-hud-mono px-5 py-2 text-xs font-semibold disabled:opacity-40">Dar cargo</button>
          )}
        </div>
      </form>
    </>
  );
}
