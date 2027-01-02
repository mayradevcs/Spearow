import { useEffect, useRef, useState } from "react";
import { SmilePlus } from "lucide-react";
import { useReactMutation, type FeedEntry } from "../api/feedApi";
import { REACOES, ReactionIcon, type ReactionKey } from "./reactionIcons";

const AVISO_MS = 7000;

const quem = (nomes: string[]) =>
  new Intl.ListFormat("pt-BR").format(nomes.length > 4 ? [...nomes.slice(0, 3), `mais ${nomes.length - 3}`] : nomes);

const ehReacao = (key: string): key is ReactionKey => key in REACOES;

export function Reactions({ entries }: { entries: FeedEntry[] }) {
  const { mutate, error, reset } = useReactMutation();
  const [painel, setPainel] = useState<"escolher" | "lista" | null>(null);
  const [apontada, setApontada] = useState<string | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const propria = entries[0]!.isViewer;

  const fontes = entries.flatMap((entry) => [entry, ...(entry.absorbed ?? [])]);
  const porPessoa = new Map(fontes.flatMap((f) => f.reactions ?? []).map((r) => [r.isViewer ? "viewer" : r.userId, r]));
  const grupos = new Map<ReactionKey, string[]>();
  for (const r of porPessoa.values()) {
    if (!ehReacao(r.key)) continue;
    const nomes = grupos.get(r.key) ?? [];
    grupos.set(r.key, r.isViewer ? ["Você", ...nomes] : [...nomes, r.displayName]);
  }
  const minhas = fontes.filter((f) => f.reactions?.some((r) => r.isViewer));
  const escolhida = [...grupos].find(([, nomes]) => nomes.includes("Você"))?.[0] ?? null;
  const ordenados = [...grupos].sort((a, b) => b[1].length - a[1].length);
  const total = ordenados.reduce((soma, [, nomes]) => soma + nomes.length, 0);

  const reagir = (reacao: ReactionKey) => {
    const alvo = minhas[0] ?? entries[entries.length - 1]!;
    const nova = reacao === escolhida ? null : reacao;
    mutate([
      ...minhas.filter((f) => f !== alvo).map((f) => ({ activityId: f.id, action: f.action, reaction: null })),
      { activityId: alvo.id, action: alvo.action, reaction: nova },
    ]);
  };

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(reset, AVISO_MS);
    return () => window.clearTimeout(timer);
  }, [error, reset]);

  useEffect(() => {
    if (!painel) return;
    const fora = (e: PointerEvent) => !raiz.current?.contains(e.target as Node) && setPainel(null);
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setPainel(null);
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [painel]);

  return (
    <div ref={raiz} className="relative mt-2 flex flex-wrap items-center gap-2">
      {total > 0 && (
        <button
          type="button"
          aria-label={`${total} ${total === 1 ? "reação" : "reações"}`}
          aria-expanded={painel === "lista"}
          onClick={() => setPainel(painel === "lista" ? null : "lista")}
          className={`font-hud-mono inline-flex h-8 cursor-pointer items-center gap-2 rounded-full px-2 text-sm font-semibold hover:bg-white/[0.08] ${escolhida ? "text-[#D8B4FE]" : "text-slate-300"}`}
        >
          <span className="flex gap-0.5">
            {ordenados.slice(0, 3).map(([reacao]) => (
              <ReactionIcon key={reacao} reacao={reacao} className="h-6 w-6" />
            ))}
          </span>
          {total}
        </button>
      )}
      {!propria && (
        <button type="button" aria-label="Reagir" aria-expanded={painel === "escolher"} onClick={() => { setPainel(painel === "escolher" ? null : "escolher"); setApontada(null); }} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-slate-400 hover:bg-white/[0.1] hover:text-white">
          <SmilePlus className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
      {painel === "lista" && total > 0 && (
        <ul className="absolute left-0 top-full z-20 mt-1 max-h-72 w-72 max-w-[72vw] overflow-y-auto rounded-2xl border border-white/[0.12] bg-[#141824] p-2 shadow-2xl">
          {ordenados.map(([reacao, nomes]) => (
            <li key={reacao}>
              <button type="button" disabled={propria} aria-pressed={reacao === escolhida} onClick={() => reagir(reacao)} className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left enabled:cursor-pointer enabled:hover:bg-white/[0.08] ${reacao === escolhida ? "bg-[#7C3AED]/30" : ""}`}>
                <ReactionIcon reacao={reacao} className="h-6 w-6 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-white">{REACOES[reacao].nome}</span>
                  <span className="block text-xs text-slate-400">{quem(nomes)}</span>
                </span>
                <span className="font-hud-mono text-xs text-slate-300">{nomes.length}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {painel === "escolher" && (
        <div className="absolute left-0 top-full z-20 mt-1 rounded-2xl border border-white/[0.12] bg-[#141824] p-2 shadow-2xl">
          <div role="group" aria-label="Reações" className="grid grid-cols-5 gap-1">
            {(Object.keys(REACOES) as ReactionKey[]).map((frase) => (
              <button
                key={frase}
                type="button"
                aria-label={REACOES[frase].nome}
                aria-pressed={frase === escolhida}
                onClick={() => {
                  reagir(frase);
                  setPainel(null);
                }}
                onPointerEnter={() => setApontada(REACOES[frase].nome)}
                onFocus={() => setApontada(REACOES[frase].nome)}
                className={`flex h-14 w-14 cursor-pointer items-center justify-center rounded-full hover:bg-white/[0.1] ${frase === escolhida ? "bg-[#7C3AED]/50" : ""}`}
              >
                <ReactionIcon reacao={frase} className="h-12 w-12" />
              </button>
            ))}
          </div>
          <p aria-hidden="true" className="pt-2 text-center text-xs font-semibold text-slate-300">{apontada ?? "Escolha uma"}</p>
        </div>
      )}
      {error && (
        <p role="alert" className="w-full text-xs text-rose-300">{error.message}</p>
      )}
    </div>
  );
}
