import { useState, type FormEvent } from "react";
import { ChevronDown, Plus, X } from "lucide-react";
import { SEARCH_DEBOUNCE_MS, useDebouncedValue } from "../../../shared/lib/useDebouncedValue";
import { useBlockedWords, useTextCheck, type CheckedField } from "../api";

const FIELDS: [CheckedField, number][] = [["Username", 20], ["Nome", 60], ["Bio", 280]];
const INPUT = "hud-cut-sm h-10 w-full min-w-0 bg-white/[0.06] px-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none";

/** Nome, username ou bio com algo daqui não é salvo, e a tentativa vira observação do Sistema. */
export function WordsTab() {
  const { words, add, remove } = useBlockedWords();
  const [term, setTerm] = useState("");
  const [sample, setSample] = useState("");
  const [field, setField] = useState<CheckedField>("Nome");
  const [open, setOpen] = useState(false);
  const checked = useDebouncedValue(sample.trim(), SEARCH_DEBOUNCE_MS);
  const check = useTextCheck(field, checked);
  const clean = term.trim().toLowerCase();
  const list = words.data ?? [];
  const limit = FIELDS.find(([name]) => name === field)![1];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (clean) add.mutate(clean, { onSuccess: () => setTerm("") });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <div role="group" aria-label="Campo testado" className="font-hud-mono flex gap-1">
          {FIELDS.map(([name]) => (
            <button key={name} type="button" aria-pressed={name === field} onClick={() => setField(name)} className={`hud-cut-sm h-8 px-3 text-xs ${name === field ? "bg-[#8B5CF6] font-semibold text-white" : "bg-white/[0.05] text-zinc-400 hover:text-white"}`}>
              {name}
            </button>
          ))}
        </div>
        <input value={sample} maxLength={limit} onChange={(e) => setSample(e.target.value)} aria-label="Testar um texto" placeholder="Testar um texto neste campo..." className={INPUT} />
        <p role="status" className={`font-hud-mono min-h-5 text-xs ${check.data?.problem ? "text-amber-300" : "text-emerald-300"}`}>
          {sample.trim() === checked && checked && check.data && (check.data.problem ? `Não seria aceito: ${check.data.problem}` : "Seria aceito.")}
        </p>
      </div>

      <form onSubmit={submit} className="flex gap-1">
        <input value={term} maxLength={40} onChange={(e) => { setTerm(e.target.value); add.reset(); }} aria-label="Adicionar palavra" placeholder="Adicionar palavra..." className={INPUT} />
        <button type="submit" disabled={!clean || add.isPending} className="hud-cut-sm font-hud-mono inline-flex shrink-0 items-center gap-1.5 bg-[#8B5CF6] px-4 text-xs font-semibold text-white disabled:opacity-40">
          <Plus className="h-3.5 w-3.5" /> Adicionar
        </button>
      </form>
      {(add.error ?? remove.error) && <p role="alert" className="font-hud-mono text-xs text-rose-300">{(add.error ?? remove.error)!.message}</p>}
      {words.isError && <p role="alert" className="text-sm text-rose-300">Não foi possível carregar a lista.</p>}

      {/* Fechada por padrão: ninguém precisa ficar olhando para isso. */}
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="hud-cut-sm font-hud-mono inline-flex h-9 items-center gap-2 bg-white/[0.06] px-4 text-xs text-zinc-300 hover:text-white">
        {open ? "Esconder" : "Ver"} palavras ({list.length})
        <ChevronDown className={`h-3.5 w-3.5 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <ul className="font-hud-mono flex flex-wrap gap-1">
          {list.filter((word) => word.includes(clean)).map((word) => (
            <li key={word}>
              <button type="button" disabled={remove.isPending} onClick={() => remove.mutate(word)} aria-label={`Tirar ${word}`} className="hud-cut-sm group inline-flex h-8 items-center gap-2 bg-white/[0.05] px-3 text-xs text-zinc-200 hover:bg-rose-500/25">
                {word}
                <X className="h-3 w-3 text-zinc-500 group-hover:text-white" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
