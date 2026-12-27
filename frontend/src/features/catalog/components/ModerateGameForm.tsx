import { useState, type CSSProperties, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useAuth } from "../../../app/AuthContext";
import { QUERY_KEYS } from "../../../shared/api/queryKeys";

interface ModerationSheet {
  hidden: boolean;
  sameGame: boolean;
  canBeSameGame: boolean;
  originalTitle: string | null;
  dlcs: { igdbId: number; name: string; coverUrl: string | null; releaseYear: number | null; listed: boolean }[];
}

const LABEL = "font-hud-mono text-[11px] uppercase leading-5 tracking-wider text-zinc-400";
const BACK = "font-hud-mono text-xs text-zinc-400 hover:text-white";

function Option({ checked, title, effect, onClick }: { checked: boolean; title: string; effect: string; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={checked} onClick={onClick} className="flex items-start gap-3 text-left">
      <span className={`hud-cut-sm mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center ${checked ? "bg-[#8B5CF6]" : "bg-white/[0.08]"}`}>
        {checked && <Check className="h-3.5 w-3.5 text-white" />}
      </span>
      <span>
        <span className="block text-sm text-white">{title}</span>
        <span className="block text-xs text-zinc-400">{effect}</span>
      </span>
    </button>
  );
}

/** A própria ficha em modo de moderação. Nada vale antes de salvar. */
export function ModerateGameForm({ igdbId, onBack }: { igdbId: number; onBack: () => void }) {
  const { apiClient } = useAuth();
  const sheet = useQuery({
    queryKey: [...QUERY_KEYS.staff, "catalog", igdbId],
    queryFn: ({ signal }) => apiClient.get<ModerationSheet>(`/api/staff/catalog/${igdbId}`, { signal }),
    retry: false,
  });

  if (sheet.data) return <SheetForm igdbId={igdbId} sheet={sheet.data} onBack={onBack} />;

  return (
    <div className="space-y-4 px-6 py-10 text-center">
      <p role="status" className="text-sm text-zinc-400">
        {sheet.isError ? "Não foi possível abrir a moderação deste jogo." : "Carregando..."}
      </p>
      <button type="button" onClick={onBack} className={BACK}>Voltar para a ficha</button>
    </div>
  );
}

function SheetForm({ igdbId, sheet, onBack }: { igdbId: number; sheet: ModerationSheet; onBack: () => void }) {
  const { apiClient } = useAuth();
  const queryClient = useQueryClient();
  const [hidden, setHidden] = useState(sheet.hidden);
  const [sameGame, setSameGame] = useState(sheet.sameGame);
  const [listed, setListed] = useState(() => new Set(sheet.dlcs.filter((d) => d.listed).map((d) => d.igdbId)));

  const gameChanged = hidden !== sheet.hidden || sameGame !== sheet.sameGame;
  const changedDlcs = sheet.dlcs.filter((d) => d.listed !== listed.has(d.igdbId));

  const save = useMutation({
    mutationFn: async () => {
      if (gameChanged) await apiClient.put(`/api/staff/catalog/${igdbId}`, { hidden, sameGame });
      for (const dlc of changedDlcs) {
        await apiClient.put(`/api/staff/catalog/${igdbId}/dlcs/${dlc.igdbId}`, { listed: listed.has(dlc.igdbId) });
      }
    },
    onSuccess: onBack,
    // Mesmo quando falha no meio, o que já foi gravado precisa aparecer.
    onSettled: () =>
      Promise.all(
        [
          QUERY_KEYS.staff,
          QUERY_KEYS.catalog,
          QUERY_KEYS.discoverGames,
          QUERY_KEYS.upcomingGames,
          QUERY_KEYS.communityHighlights,
          QUERY_KEYS.shelf,
          ["game-dlcs"],
          ["game-dlc-counts"],
        ].map((queryKey) => queryClient.invalidateQueries({ queryKey }))
      ),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  const toggle = (id: number) =>
    setListed((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 px-5 py-4 sm:px-6">
      <div className="space-y-3">
        <Option
          checked={hidden}
          title="Tirar do catálogo"
          effect="Some da busca e não pode ser adicionado. Quem já tem continua com ele."
          onClick={() => setHidden(!hidden)}
        />
        {sheet.canBeSameGame && (
          <Option
            checked={sameGame}
            title="É o mesmo jogo, só com gráfico novo"
            effect={`Vale metade do XP para quem já zerou ${sheet.originalTitle ?? "o original"}.`}
            onClick={() => setSameGame(!sameGame)}
          />
        )}
      </div>

      {sheet.dlcs.length > 0 && (
        <div className="border-t border-white/[0.12] pt-3">
          <p className={`${LABEL} mb-2`}>
            DLCs no Spearow ({listed.size} de {sheet.dlcs.length})
          </p>
          <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
            {sheet.dlcs.map((dlc) => {
              const on = listed.has(dlc.igdbId);
              return (
                <li key={dlc.igdbId}>
                  <button type="button" aria-pressed={on} onClick={() => toggle(dlc.igdbId)} className="flex w-full items-center gap-3 py-1.5 text-left">
                    <span className={`hud-cut-sm aspect-[2/3] w-10 shrink-0 bg-white/[0.06] ${on ? "" : "opacity-40"}`}>
                      {dlc.coverUrl && <img src={dlc.coverUrl} alt="" className="h-full w-full object-cover" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm ${on ? "text-white" : "text-zinc-400"}`}>{dlc.name}</span>
                      <span className="font-hud-mono block text-[11px] text-zinc-500">{dlc.releaseYear}</span>
                    </span>
                    <span className={`hud-cut-sm font-hud-mono shrink-0 px-3 py-1 text-xs ${on ? "bg-[#8B5CF6] font-semibold text-white" : "bg-white/[0.05] text-zinc-400"}`}>
                      {on ? "Entra" : "Fora"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {save.error && <p role="alert" className="text-sm text-rose-300">{save.error.message}</p>}

      <div className="flex items-center justify-end gap-4">
        <button type="button" onClick={onBack} className={BACK}>Cancelar</button>
        <button type="submit" disabled={(!gameChanged && !changedDlcs.length) || save.isPending} style={{ "--cor": "#C4B5FD" } as CSSProperties} className="botao-principal font-hud-mono px-5 py-2 text-xs font-semibold disabled:opacity-40">
          Salvar
        </button>
      </div>
    </form>
  );
}
