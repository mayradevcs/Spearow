import { useState, type CSSProperties } from "react";
import { useDecideDlcQueue, useDlcQueue, type QueuedDlc } from "../api";
import { groupBy } from "../lib/groupBy";

const RULES = "Entra se for coisa à parte, com fim, jogável sem internet e com cara de expansão ou mini-campanha.";
const CHECKBOX = "size-5 shrink-0 cursor-pointer accent-[#A78BFA] [color-scheme:dark]";

const shortName = (dlc: QueuedDlc) =>
  dlc.name.includes(" - ") ? dlc.name.slice(dlc.name.indexOf(" - ") + 3) : dlc.name.replace(`${dlc.parentTitle}: `, "");

export function DlcQueueTab() {
  const queue = useDlcQueue();
  const decide = useDecideDlcQueue();
  const [selected, setSelected] = useState<number[]>([]);

  if (!queue.data) {
    return <p role="status" className="text-sm text-zinc-400">{queue.isError ? "Não foi possível carregar." : "Carregando..."}</p>;
  }
  if (!queue.data.length) {
    return <p className="py-16 text-center text-sm text-zinc-400">Nenhuma DLC esperando.</p>;
  }

  const marked = queue.data.map((dlc) => dlc.igdbId).filter((id) => selected.includes(id));
  const toggle = (ids: number[]) =>
    setSelected((current) =>
      ids.every((id) => current.includes(id))
        ? current.filter((id) => !ids.includes(id))
        : [...new Set([...current, ...ids])]
    );
  const send = (listed: boolean) => decide.mutate({ igdbIds: marked, listed }, { onSuccess: () => setSelected([]) });
  const games = [...groupBy(queue.data, (dlc) => String(dlc.parentIgdbId)).values()];

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-400">{RULES}</p>

      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-4 border-b border-white/[0.08] bg-[#0B0F17] py-3">
        <button type="button" onClick={() => toggle(queue.data.map((dlc) => dlc.igdbId))} className="cursor-pointer text-xs text-[#C4B5FD]">
          Marcar todas
        </button>
        <button type="button" disabled={!marked.length} onClick={() => setSelected([])} className="cursor-pointer text-xs text-slate-300 disabled:opacity-40">
          Limpar
        </button>
        <span className={`flex-1 text-sm ${marked.length ? "font-bold text-[#C4B5FD]" : "text-slate-400"}`}>{marked.length} marcadas</span>
        <button type="button" disabled={!marked.length || decide.isPending} onClick={() => send(false)} className="cursor-pointer px-3 text-xs font-semibold text-red-300 disabled:opacity-40">
          Recusar
        </button>
        <button type="button" disabled={!marked.length || decide.isPending} onClick={() => send(true)} className="botao-principal cursor-pointer px-3 text-xs font-semibold disabled:opacity-40" style={{ "--cor": "#C4B5FD" } as CSSProperties}>
          Aprovar
        </button>
      </div>
      {decide.error && <p role="alert" className="text-sm text-rose-300">{decide.error.message}</p>}

      {games.map((dlcs) => {
        const ids = dlcs.map((dlc) => dlc.igdbId);
        const parent = dlcs[0]!.parentTitle ?? "Jogo sem título";
        return (
          <section key={dlcs[0]!.parentIgdbId} className="space-y-3">
            <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold text-white">
              <input type="checkbox" className={CHECKBOX} checked={ids.every((id) => marked.includes(id))} onChange={() => toggle(ids)} />
              {parent}
              <span className="font-hud-mono text-xs text-slate-400">
                {ids.filter((id) => marked.includes(id)).length} de {ids.length}
              </span>
            </label>
            <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(7rem,1fr))]">
              {dlcs.map((dlc) => {
                const checked = marked.includes(dlc.igdbId);
                return (
                  <label key={dlc.igdbId} className="flex min-w-0 cursor-pointer flex-col transition-transform hover:-translate-y-1">
                    <span className="block aspect-[2/3] w-full rounded-sm bg-[#111622]">
                      {dlc.coverUrl && <img src={dlc.coverUrl} alt="" loading="lazy" className="hud-cut-sm h-full w-full object-cover" />}
                    </span>
                    <span className="mt-2 flex items-start gap-2">
                      <input type="checkbox" className={CHECKBOX} checked={checked} onChange={() => toggle([dlc.igdbId])} />
                      <span title={dlc.name} className={`line-clamp-2 text-xs ${checked ? "font-bold text-[#C4B5FD]" : "text-zinc-200"}`}>
                        {shortName(dlc)}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
