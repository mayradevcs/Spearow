import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Dices, Play } from "lucide-react";
import type { ShelfEntryDto, ShelfStatusSlug } from "../../../shared/api/types";
import { PlatformIcon } from "../../../shared/ui/PlatformIcon";
import {
  buildShelfCardViewModel,
  Checkpoint,
  getEntryMetaLine,
  ShelfCardCoverButton,
  TimeColumns,
} from "../../shelf";

const CAPA_MINIMA = 112;
/** No celular passa uma capa grande por vez. */
const CAPA_CELULAR = 240;
/** Capas na fileira no computador, sempre as mesmas para a esteira não mudar de tamanho. */
const FILEIRA = 7;
const LARGURA_CELULAR = 500;
/** Teto para listas curtas: 3 capas não viram 3 pôsteres gigantes. */
const CAPA_MAXIMA = 180;
const VAO = 8;
const PARADA = 34;
const MINIMO = 3;

/** Máximo de jogos que passam num giro. Todos da disputa podem ser sorteados. */
const LIMITE = 16;

function embaralhar(jogos: ShelfEntryDto[]) {
  return jogos
    .map((jogo) => ({ jogo, chave: Math.random() }))
    .sort((a, b) => a.chave - b.chave)
    .map(({ jogo }) => jogo);
}

/** Sorteia o elenco do giro e passa por todo ele antes de repetir algum. */
function montarFita(bolo: ShelfEntryDto[], tamanho: number) {
  const elenco = embaralhar(bolo).slice(0, LIMITE);
  const fita: ShelfEntryDto[] = [];
  while (fita.length < tamanho) {
    const volta = embaralhar(elenco);
    if (volta[0] === fita.at(-1)) volta.reverse();
    fita.push(...volta);
  }
  return fita;
}
const LISTAS: { status: ShelfStatusSlug; texto: string; cor: string }[] = [
  { status: "quero-jogar", texto: "Quero jogar", cor: "text-[#7DD3FC]" },
  { status: "pausados", texto: "Pausados", cor: "text-[#FCD34D]" },
  { status: "jogando-agora", texto: "Jogando agora", cor: "text-[#6EE7B7]" },
];
const ACAO: Record<string, string> = {
  "quero-jogar": "Começar",
  pausados: "Retomar",
  "jogando-agora": "Registrar jogatina",
};

export function Roulette({
  jogos,
  onAbrir,
  onJogar,
  onVer,
}: {
  jogos: ShelfEntryDto[];
  onAbrir: (e: ShelfEntryDto) => void;
  onJogar: (e: ShelfEntryDto) => void | Promise<void>;
  onVer: (e: ShelfEntryDto) => void;
}) {
  const [listas, setListas] = useState<ShelfStatusSlug[]>(["quero-jogar"]);
  const [giro, setGiro] = useState<{ fita: ShelfEntryDto[]; vez: number; parou: boolean } | null>(null);

  const [falhou, setFalhou] = useState(false);

  const [moldura, setMoldura] = useState<HTMLDivElement | null>(null);
  const [largura, setLargura] = useState(0);
  useEffect(() => {
    if (!moldura) return;
    const observador = new ResizeObserver(([e]) => setLargura(e.contentRect.width));
    observador.observe(moldura);
    return () => observador.disconnect();
  }, [moldura]);

  // Embaralha uma vez por visita, para não aparecerem sempre as mesmas capas paradas.
  const [ordem] = useState(() => embaralhar(jogos).map((j) => j.gameId));
  const disponiveis = (status: ShelfStatusSlug) => jogos.filter((j) => j.status === status && !j.isUnreleased);
  const bolo = listas.flatMap(disponiveis);
  const suficiente = bolo.length >= MINIMO;
  const girando = giro !== null && !giro.parou;
  const celular = largura < LARGURA_CELULAR;
  // Só capas inteiras, em número ímpar, para a do meio ficar no centro. Não depende das listas ligadas.
  const cabem = celular ? 1 : Math.min(FILEIRA, Math.floor((largura + VAO) / (CAPA_MINIMA + VAO)));
  const visiveis = Math.max(1, cabem % 2 === 0 ? cabem - 1 : cabem);
  // As capas crescem até a fileira ocupar a largura toda.
  const capaNaFileira = Math.min(celular ? CAPA_CELULAR : CAPA_MAXIMA, (largura - VAO * (visiveis - 1)) / visiveis);
  const capa = largura ? capaNaFileira : CAPA_MINIMA;
  const passo = capa + VAO;
  const altura = (capa * 4) / 3;
  const repouso = (visiveis - 1) / 2;
  // Parada, a fileira não repete jogo: com poucos, eles ficam centralizados na mesma moldura.
  const paradas = [...bolo].sort((a, b) => ordem.indexOf(a.gameId) - ordem.indexOf(b.gameId)).slice(0, visiveis);
  const meio = giro ? PARADA : repouso;
  const forade = jogos.filter((j) => listas.includes(j.status) && j.isUnreleased).length;
  // Relê da estante: depois de "Começar", o jogo sorteado muda de lista.
  const parado = giro?.parou ? giro.fita[PARADA] : null;
  const sorteado = parado && (jogos.find((j) => j.gameId === parado.gameId) ?? parado);
  const vm = sorteado && buildShelfCardViewModel(sorteado);

  const alternar = (status: ShelfStatusSlug) => {
    setGiro(null);
    setFalhou(false);
    setListas((atual) => (atual.includes(status) ? atual.filter((s) => s !== status) : [...atual, status]));
  };
  const girar = () => {
    setFalhou(false);
    setGiro({ fita: montarFita(bolo, PARADA + 8), vez: (giro?.vez ?? 0) + 1, parou: false });
  };

  const jogar = async (jogo: ShelfEntryDto) => {
    setFalhou(false);
    try {
      await onJogar(jogo);
    } catch {
      setFalhou(true);
    }
  };

  const desenharCapa = (jogo: ShelfEntryDto, i: number) => (
    <motion.div
      // Parada, a chave é o jogo: só a capa que entra anima, e as outras deslizam para abrir espaço.
      key={giro ? i : jogo.gameId}
      layout={!giro}
      initial={giro ? false : { opacity: 0, scale: 0.7 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.7 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="shrink-0 bg-[#161C2B]"
      style={{ width: capa, height: altura }}
    >
      {celular && !giro ? (
        // Antes do primeiro sorteio, uma capa sozinha pareceria uma recomendação pronta.
        <span aria-hidden="true" className="flex h-full items-center justify-center text-7xl font-bold text-[#8B5CF6]">?</span>
      ) : (
        <button type="button" disabled={giro !== null} onClick={() => onVer(jogo)} aria-label={jogo.title} className="group block h-full w-full overflow-hidden">
          {jogo.coverUrl ? (
            <img loading="lazy" decoding="async" src={jogo.coverUrl} alt="" className="h-full w-full object-cover transition-[filter] duration-300 group-enabled:group-hover:brightness-110" />
          ) : (
            <span className="block p-2 text-xs text-zinc-300">{jogo.title}</span>
          )}
        </button>
      )}
    </motion.div>
  );

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Listas que entram no sorteio" className="font-hud-mono flex flex-wrap items-center gap-x-6 gap-y-2">
        <span className="pb-1 text-xs uppercase tracking-wider text-zinc-400">Sortear entre:</span>
        {LISTAS.map((lista) => {
          const ligada = listas.includes(lista.status);
          return (
            <button
              key={lista.status}
              type="button"
              aria-pressed={ligada}
              disabled={girando}
              onClick={() => alternar(lista.status)}
              className={`inline-flex items-center gap-1 border-b-[3px] pb-1 text-xs font-medium uppercase tracking-wider ${
                ligada ? `${lista.cor} border-current` : "border-white/20 text-zinc-300 hover:border-white/60 hover:text-white"
              }`}
            >
              {ligada && <Check aria-hidden="true" className="h-3.5 w-3.5" />}
              {lista.texto} <span className="tabular-nums text-white">({disponiveis(lista.status).length})</span>
            </button>
          );
        })}
      </div>

      {/* "wait": o que entra só aparece depois que o anterior recua e some. */}
      <AnimatePresence initial={false} mode="wait">
      {!suficiente ? (
        <motion.p key="aviso" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="font-hud-mono text-xs text-amber-300">
          Escolha listas com {MINIMO} jogos ou mais
        </motion.p>
      ) : sorteado && vm ? (
        <motion.article
          key="resultado"
          role="status"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.85 }}
          className="flex gap-4 border-t border-white/[0.12] pt-4 sm:gap-6"
        >
          <ShelfCardCoverButton
            entry={sorteado}
            onOpenCampaignDrawer={onVer}
            className="group aspect-[3/4] w-32 shrink-0 self-start overflow-hidden rounded-md border-[3px] border-[#8B5CF6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] sm:w-48"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <p className="font-hud-mono text-xs uppercase tracking-wider text-[#D8B4FE]">Saiu na roleta</p>
            <div>
              <button type="button" onClick={() => onVer(sorteado)} className="text-left text-2xl font-bold text-white hover:text-[#D8B4FE]">
                {sorteado.title}
              </button>
              <p className="mt-0.5 text-[13px] text-slate-400">{getEntryMetaLine(sorteado)}</p>
            </div>
            <p className="font-hud-mono flex items-center gap-1.5 text-xs text-zinc-200">
              {sorteado.platform && (
                <>
                  <PlatformIcon platform={sorteado.platform} className="h-4 w-4 shrink-0" />
                  {sorteado.platform}
                  <span aria-hidden="true">·</span>
                </>
              )}
              {LISTAS.find((l) => l.status === sorteado.status)?.texto}
            </p>
            <TimeColumns played={vm.playedTime} estimates={vm.estimates} />
            <Checkpoint entry={sorteado} onOpen={onAbrir} />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void jogar(sorteado)}
                className="botao-principal inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2 text-xs font-semibold [--cor:#a78bfa]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {ACAO[sorteado.status]}
              </button>
              <button
                type="button"
                onClick={girar}
                className="hud-cut-sm inline-flex items-center gap-1.5 whitespace-nowrap bg-white/[0.08] px-4 py-2 text-xs font-semibold text-white hover:bg-white/[0.14]"
              >
                <Dices className="h-3.5 w-3.5" />
                Sortear de novo
              </button>
            </div>
            {falhou && (
              <p role="alert" className="text-xs text-rose-300">
                Não foi possível começar agora. Tente de novo.
              </p>
            )}
          </div>
        </motion.article>
      ) : (
        <motion.div
          key="fita"
          className="space-y-3"
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.85 }}
          transition={{ duration: 0.25 }}
        >
          <div ref={setMoldura}>
            <div className="mx-auto max-w-full border-y border-white/[0.12] py-3" style={{ width: visiveis * passo - VAO }}>
            <div className="relative overflow-hidden" style={{ height: altura }}>
              {giro ? (
                // AnimatePresence próprio: o de fora tem initial={false}, que desligaria o primeiro giro.
                <AnimatePresence>
                  <motion.div
                    key={giro.vez}
                    className="absolute left-1/2 flex gap-2"
                    initial={{ x: -(repouso * passo + capa / 2) }}
                    animate={{ x: -(meio * passo + capa / 2) }}
                    transition={{ duration: 4, ease: [0.12, 0.7, 0.1, 1] }}
                    onAnimationComplete={() => setGiro((g) => (g ? { ...g, parou: true } : g))}
                  >
                    {giro.fita.map(desenharCapa)}
                  </motion.div>
                </AnimatePresence>
              ) : (
                <div className="relative flex justify-center gap-2">
                  <AnimatePresence initial={false} mode="popLayout">
                    {paradas.map(desenharCapa)}
                  </AnimatePresence>
                </div>
              )}
              {/* Marcador do meio, só durante o giro: parado, pareceria um sorteio já feito. */}
              {girando && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 border-[3px] border-[#8B5CF6]" style={{ width: capa }} />
              )}
            </div>
            </div>
          </div>
          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              disabled={girando}
              onClick={girar}
              className="botao-principal inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2 text-xs font-semibold [--cor:#a78bfa] disabled:opacity-45"
            >
              <Dices className="h-3.5 w-3.5" />
              {girando ? "Sorteando..." : "Sortear um jogo"}
            </button>
            {bolo.length > LIMITE && <span className="font-hud-mono text-xs text-zinc-400">{bolo.length} jogos na disputa</span>}
            {forade > 0 && (
              <span className="font-hud-mono text-xs text-zinc-400">
                {forade === 1 ? "1 jogo ainda não lançado fica de fora" : `${forade} jogos ainda não lançados ficam de fora`}
              </span>
            )}
          </div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
