import { useRetired, type RetiredItem } from "../api";

function Row({ item, busy, onRestore }: { item: RetiredItem; busy: boolean; onRestore: () => void }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <span className="hud-cut-sm aspect-[2/3] w-10 shrink-0 bg-white/[0.06]">
        {item.coverUrl && <img src={item.coverUrl} alt="" className="h-full w-full object-cover" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-white">{item.name}</span>
        <span className="font-hud-mono block text-[11px] text-zinc-500">{item.kind}</span>
      </span>
      <button type="button" disabled={busy} onClick={onRestore} aria-label={`Devolver ${item.name}`} className="hud-cut-sm font-hud-mono bg-white/[0.06] px-3 py-1.5 text-xs text-zinc-300 hover:text-white disabled:opacity-40">
        Devolver
      </button>
    </li>
  );
}

/** O que a moderação tirou do catálogo, para poder voltar. */
export function RetiredTab() {
  const { list, restore } = useRetired();

  if (list.isError) return <p role="alert" className="text-sm text-rose-300">Não foi possível carregar a lista.</p>;
  if (!list.data) return <p role="status" className="text-sm text-zinc-400">Carregando...</p>;

  return (
    <div className="space-y-3">
      {restore.error && <p role="alert" className="font-hud-mono text-xs text-rose-300">{restore.error.message}</p>}
      {list.data.length === 0 ? (
        <p className="text-sm text-zinc-400">Nada foi retirado. O que sair do catálogo aparece aqui, para poder voltar.</p>
      ) : (
        <ul className="divide-y divide-white/[0.08]">
          {list.data.map((item) => (
            <Row key={item.path} item={item} busy={restore.isPending} onRestore={() => restore.mutate(item)} />
          ))}
        </ul>
      )}
    </div>
  );
}
