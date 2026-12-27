import { useState, type FormEvent } from "react";
import { Eye } from "lucide-react";
import { formatAccountDateTimePtBr } from "../../../shared/lib/formatters";
import { useModeration, type StaffPersonDetail } from "../api";
import { authorName } from "../labels";

/** Recado interno da equipe sobre alguém. A própria pessoa nunca vê. */
export function StaffNotes({ detail }: { detail: StaffPersonDetail }) {
  const { addNote } = useModeration(detail.person.username);
  const [text, setText] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (text.trim()) addNote.mutate(text.trim(), { onSuccess: () => setText("") });
  };

  return (
    <div className="space-y-2">
      <p className="font-hud-mono flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-zinc-400">
        <Eye className="h-3.5 w-3.5" /> Observações da equipe
      </p>
      <ul className="max-h-32 space-y-2 overflow-y-auto">
        {detail.notes.map((note) => (
          <li key={note.id} className="border-l-2 border-[#38BDF8] pl-3">
            <p className="break-words text-sm text-zinc-200">{note.text}</p>
            <p className="font-hud-mono text-xs text-zinc-500">{authorName(note.authorUsername)} · {formatAccountDateTimePtBr(note.createdAtUtc)}</p>
          </li>
        ))}
      </ul>
      <form onSubmit={submit} className="flex gap-1">
        <input value={text} maxLength={300} onChange={(e) => setText(e.target.value)} aria-label="Nova observação" placeholder="Algo suspeito? Anote para a equipe..." className="hud-cut-sm h-9 min-w-0 flex-1 bg-white/[0.06] px-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none" />
        <button type="submit" disabled={!text.trim() || addNote.isPending} className="hud-cut-sm font-hud-mono h-9 bg-[#8B5CF6] px-4 text-xs font-semibold text-white disabled:opacity-40">Anotar</button>
      </form>
      {addNote.error && <p role="alert" className="text-sm text-rose-300">{addNote.error.message}</p>}
    </div>
  );
}
