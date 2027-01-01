import { useMemo, useState, type ReactNode } from "react";
import { Gamepad2, Pencil } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { useFranchiseSearch } from "../../../shared/api/useFranchiseSearch";
import { resolveCompletedRuns } from "../../../shared/lib/campaignRuns";
import { coverSrcSet } from "../../../shared/lib/formatters";
import { PlatformIcon } from "../../../shared/ui/PlatformIcon";
import { PROFILE_PLATFORMS } from "../../../shared/constants/platforms";
import { useGameArt, useProfileLayout } from "../api/profileLayoutApi";
import { setEdicao, useEdicao } from "../lib/profileEditStore";
import { ProfileHighlightPicker } from "./ProfileHighlightPicker";
import { SectionTitle } from "./SectionTitle";

const MAX_PLATINAS = 6;
const BLOCOS = [
  { id: "platinas", nome: "Platinas" },
  { id: "suas", nome: "Minhas plataformas" },
  { id: "longo", nome: "Zerado mais longo" },
  { id: "ano", nome: "Ano em que mais zerou" },
  { id: "antigo", nome: "Jogo mais antigo zerado" },
  { id: "franquia", nome: "Franquia completa" },
  { id: "dificil", nome: "Platina mais demorada" },
  { id: "rezerado", nome: "Jogo que mais zerou" },
  { id: "plataformas", nome: "Plataformas com platina" },
  { id: "seguidos", nome: "Anos jogando" },
] as const;
type Bloco = (typeof BLOCOS)[number]["id"];
function horas(minutos: number) {
  return minutos < 60 ? `${minutos}min` : `${Math.round(minutos / 60)}h`;
}

type RecordeProps = { titulo: string; valor: string; legenda: string };

function Recorde({ titulo, valor, legenda }: RecordeProps) {
  return (
    <div className="flex w-full min-w-0 flex-col border-t border-white/[0.06] pt-2">
      <span className="w-full truncate font-hud-mono text-xl font-bold text-[#FDE68A]" title={valor}>{valor}</span>
      <span className="w-full truncate text-xs text-zinc-200" title={titulo}>{titulo}</span>
      <span className="w-full truncate text-xs text-slate-400" title={legenda}>{legenda}</span>
    </div>
  );
}

export function ProfileHighlightsCard({ shelf, largura, medindo = false, plataformas, favorita, isLoading = false, onOpenCampaignDrawer }: { shelf: ShelfEntryDto[]; largura: number; medindo?: boolean; plataformas: string[]; favorita?: string; isLoading?: boolean; onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void }) {
  const { layout, save } = useProfileLayout();
  const { editando: noModo } = useEdicao();
  const editando = noModo && !medindo;
  const { data: franquias } = useFranchiseSearch("", true);

  const dados = useMemo(() => {
    const platinas: { entry: ShelfEntryDto; platform: string; year: number | null }[] = [];
    const zerados: ShelfEntryDto[] = [];
    const porAno = new Map<number, ShelfEntryDto[]>();
    let longo: { entry: ShelfEntryDto; minutos: number } | undefined;

    for (const entry of shelf) {
      const runs = resolveCompletedRuns(entry);
      if (runs.length === 0) continue;
      zerados.push(entry);
      for (const run of runs) {
        const minutos = run.totalMinutes ?? 0;
        if (minutos > (longo?.minutos ?? 0)) longo = { entry, minutos };
        if (run.completedYear) porAno.set(run.completedYear, [...(porAno.get(run.completedYear) ?? []), entry]);
      }
      const platina = runs.find((run) => run.completionTier === "Platinum");
      if (platina) platinas.push({ entry, platform: platina.platform || entry.platform, year: platina.completedYear ?? null });
    }

    platinas.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
    const media = (e: ShelfEntryDto) => e.completionistMinutes ?? e.timeToBeatCompletelyMinutes ?? 0;
    const rezerado = zerados
      .map((entry) => ({ entry, vezes: resolveCompletedRuns(entry).length }))
      .filter((item) => item.vezes > 1)
      .sort((a, b) => b.vezes - a.vezes)[0];
    let seguidos = { total: 0, de: 0, ate: 0 };
    let atual = { total: 0, de: 0, ate: 0 };
    for (const ano of [...porAno.keys()].sort((a, b) => a - b)) {
      atual = ano === atual.ate + 1 ? { total: atual.total + 1, de: atual.de, ate: ano } : { total: 1, de: ano, ate: ano };
      if (atual.total >= seguidos.total) seguidos = atual;
    }
    return {
      platinas,
      zerados,
      longo,
      rezerado,
      seguidos,
      porAno,
      dificil: platinas.map((p) => p.entry).filter((e) => media(e) > 0).sort((a, b) => media(b) - media(a))[0],
      plataformas: [...new Set(platinas.map((p) => p.platform))],
      ano: [...porAno].sort(([ya, a], [yb, b]) => b.length - a.length || yb - ya)[0],
      antigo: zerados.filter((e) => e.releaseYear > 0).sort((a, b) => a.releaseYear - b.releaseYear)[0],
    };
  }, [shelf]);

  const franquia = (franquias ?? [])
    .filter((f) => f.count > 1)
    .map((f) => ({ ...f, feitos: dados.zerados.filter((e) => e.franchiseSlug === f.slug) }))
    .filter((f) => f.feitos.length > 0)
    .sort((a, b) => b.feitos.length / b.count - a.feitos.length / a.count || b.count - a.count)[0];
  const completa = franquia && franquia.feitos.length >= franquia.count;

  const alternar = <T,>(lista: T[], item: T) => (lista.includes(item) ? lista.filter((i) => i !== item) : [...lista, item]);

  const escolhidas = layout.pinnedPlatinums.flatMap((id) => dados.platinas.filter((p) => p.entry.gameId === id));
  const vitrine = [...escolhidas, ...dados.platinas.filter((p) => !escolhidas.includes(p))].slice(0, MAX_PLATINAS);
  const abre = onOpenCampaignDrawer;
  const [escolhendo, setEscolhendo] = useState(false);
  const destaque = dados.zerados.find((e) => e.gameId === layout.highlightGameId);
  const artes = useGameArt(destaque?.gameId ?? null);
  const arte = layout.highlightArtUrl ?? artes[0]?.url ?? destaque?.bannerUrl ?? undefined;
  const altura = layout.highlightArtPosition;
  const alturaBanner = Math.min(200, Math.round(largura * 0.32));
  const { longo, ano, antigo, dificil, rezerado, seguidos } = dados;
  const recordes: { id: Bloco; tem: boolean; valor: string; legenda: string }[] = [
    { id: "longo", tem: Boolean(longo), valor: longo ? horas(longo.minutos) : "—", legenda: longo?.entry.title ?? "Registre sessões para medir" },
    { id: "ano", tem: Boolean(ano), valor: ano ? String(ano[0]) : "—", legenda: ano ? `${ano[1].length} ${ano[1].length === 1 ? "jogo zerado" : "jogos zerados"}` : "Informe o ano ao zerar" },
    { id: "antigo", tem: Boolean(antigo), valor: antigo ? String(antigo.releaseYear) : "—", legenda: antigo?.title ?? "Zere um jogo" },
    { id: "franquia", tem: Boolean(franquia), valor: completa ? franquia.name : "Nenhuma ainda", legenda: completa ? `Zerou os ${franquia.count} jogos` : franquia ? `${franquia.name}: ${franquia.feitos.length} de ${franquia.count} jogos` : "Zere todos os jogos de uma série" },
    { id: "dificil", tem: Boolean(dificil), valor: dificil ? horas(dificil.completionistMinutes ?? dificil.timeToBeatCompletelyMinutes ?? 0) : "—", legenda: dificil ? `${dificil.title} · média` : "Platine um jogo" },
    { id: "rezerado", tem: Boolean(rezerado), valor: rezerado ? `${rezerado.vezes} vezes` : "—", legenda: rezerado?.entry.title ?? "Zere um jogo de novo" },
    { id: "plataformas", tem: dados.plataformas.length > 1, valor: String(dados.plataformas.length), legenda: dados.plataformas.join(", ") || "Platine em mais de uma" },
    { id: "seguidos", tem: seguidos.total > 1, valor: seguidos.total > 1 ? `${seguidos.total} anos` : "—", legenda: seguidos.total > 1 ? `${seguidos.de} a ${seguidos.ate}` : "Zere em anos seguidos" },
  ];
  const nome = (id: Bloco) => BLOCOS.find((b) => b.id === id)!.nome;
  const cartoes = recordes
    .filter((r) => r.tem)
    .map((r) => <Recorde key={r.id} titulo={nome(r.id)} valor={r.valor} legenda={r.legenda} />);

  const grade = (itens: ReactNode[], max: number, vao: string) => (
    <div className="grid" style={{ gridTemplateColumns: `repeat(${Math.ceil(itens.length / Math.ceil(itens.length / max))}, minmax(0, 1fr))`, gap: `0.75rem ${vao}` }}>{itens}</div>
  );

  const capas = editando ? dados.platinas : vitrine;
  const mostraPlatinas = editando || capas.length > 0;
  const suas = editando || plataformas.length > 0;

  const dividida = !editando && mostraPlatinas && capas.length <= 2 && largura >= 640 && cartoes.length > 0;
  const meia = (largura - 32) / 2;

  const blocoPlatinas = (espaco: number) => {
    const util = espaco - 24 - Math.max(54, String(dados.platinas.length).length * 39);
    const porLinha = Math.min(capas.length, Math.max(1, Math.floor((util + 12) / 96)));
    const deitada = !editando && (util - 12 * (porLinha - 1)) / porLinha > 200;
    return (
      <div className="flex items-start gap-6">
        <div className="shrink-0 text-center">
          <p className="font-hud-mono font-bold tabular-nums text-[#FDE68A]" style={{ fontSize: "4rem", lineHeight: 1 }}>{dados.platinas.length}</p>
          <p className="mt-1 text-sm text-slate-400">{dados.platinas.length === 1 ? "platina" : "platinas"}</p>
        </div>
        {capas.length === 0 ? (
          <p className="text-sm text-slate-400">Seu primeiro 100% aparece aqui.</p>
        ) : (
          <div className="grid min-w-0 flex-1" style={{ gridTemplateColumns: `repeat(${editando ? Math.max(porLinha, Math.min(6, Math.floor((util + 12) / 96))) : porLinha}, minmax(0, 1fr))`, gap: "0.75rem" }}>
            {capas.map(({ entry, platform, year }) => {
              const media = entry.completionistMinutes ?? entry.timeToBeatCompletelyMinutes;
              const fixada = layout.pinnedPlatinums.includes(entry.gameId);
              return (
                <button
                  key={entry.id}
                  type="button"
                  aria-pressed={editando ? fixada : undefined}
                  onClick={() => (editando ? save({ pinnedPlatinums: alternar(layout.pinnedPlatinums, entry.gameId).slice(-MAX_PLATINAS) }) : abre?.(entry))}
                  className={`flex min-w-0 cursor-pointer text-left transition-[filter] hover:brightness-125 ${deitada ? "items-center gap-3" : "flex-col"}`}
                >
                  <div className="hud-cut-sm relative aspect-[2/3] w-full shrink-0 bg-[#111622]" style={deitada ? { width: "6rem" } : undefined}>
                    {entry.coverUrl ? <img src={entry.coverUrl} srcSet={coverSrcSet(entry.coverUrl)} alt={entry.title} className="h-full w-full object-cover" /> : <span className="flex h-full w-full items-center justify-center text-slate-400"><Gamepad2 className="size-5" aria-hidden="true" /></span>}
                    {editando && fixada && (
                      <span className="absolute inset-x-0 bottom-0 py-1 text-center text-xs font-semibold text-white" style={{ background: "#7C3AED" }}>Na frente</span>
                    )}
                  </div>
                  <span className="flex w-full min-w-0 flex-col">
                    <span className="mt-1.5 w-full truncate text-xs font-medium text-zinc-100" title={entry.title}>{entry.title}</span>
                    <span className="w-full truncate font-hud-mono text-[0.6875rem] text-slate-400">{[platform, year].filter(Boolean).join(" · ")}</span>
                    {media ? <span className="font-hud-mono text-[0.6875rem] text-[#FDE68A]">média {horas(media)}</span> : null}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const blocoDestaque = () => (
      <div>
        {destaque && (
          <button type="button" onClick={() => (editando ? setEscolhendo(true) : abre?.(destaque))} aria-label={editando ? "Editar jogo e imagem em destaque" : undefined} className="flex w-full min-w-0 cursor-pointer flex-col text-left">
            <div className={`relative w-full ${editando ? "border-2 border-dashed" : ""}`} style={editando ? { padding: "0.375rem", borderColor: "#A78BFA" } : undefined}>
            {editando && (
              <Pencil className="pointer-events-none absolute z-10 h-4 w-4 text-white" style={{ top: "1rem", right: "1rem", filter: "drop-shadow(0 0 2px rgb(0 0 0 / 0.9))" }} aria-hidden="true" />
            )}
            <div className="hud-cut-sm relative w-full bg-[#111622]" style={{ height: alturaBanner }}>
              {arte && <img src={arte} alt={destaque.title} className="h-full w-full object-cover" style={{ objectPosition: `50% ${altura}%` }} />}
            </div>
            </div>
          </button>
        )}
        {editando && dados.zerados.length > 0 && (
          <ProfileHighlightPicker
            zerados={dados.zerados}
            destaque={destaque}
            proporcao={largura / alturaBanner}
            open={escolhendo}
            onOpenChange={setEscolhendo}
          />
        )}
      </div>
  );
  const blocoRecordes = (espaco: number) => grade(cartoes, Math.min(4, Math.max(1, Math.floor(espaco / 152))), "1rem");

  const nadaZerado = dados.zerados.length === 0;
  const vazio = !editando && !mostraPlatinas && !destaque && !suas && cartoes.length === 0;

  return (
    <section data-testid="bento-highlights" className="flex min-w-0 flex-col gap-5">
      <SectionTitle titulo="Destaques">
        {!noModo && (
          <button type="button" onClick={() => setEdicao({ editando: true })} className="inline-flex cursor-pointer items-center gap-1 font-hud-mono text-[0.6875rem] text-slate-400 transition-colors hover:text-[#D8B4FE]">
            <Pencil className="h-3 w-3" />
            Editar
          </button>
        )}
      </SectionTitle>

      {isLoading ? (
        <div className="h-40 animate-pulse rounded-sm bg-white/[0.04]" />
      ) : nadaZerado && !editando ? (
        <div className="space-y-2">
          <p className="text-sm font-medium text-[#F8FAFC]">Sua vitrine começa no primeiro zerado</p>
          <p className="text-xs leading-relaxed text-slate-400">Platinas e recordes seus aparecem aqui sozinhos conforme você joga.</p>
        </div>
      ) : vazio ? (
        <p className="text-sm text-slate-400">Platinas e recordes aparecem aqui conforme você joga.</p>
      ) : (
        <>
          {(destaque || (editando && dados.zerados.length > 0)) && blocoDestaque()}
          {dividida ? (
            <div className="grid items-start" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "2rem" }}>
              {blocoPlatinas(meia)}
              {blocoRecordes(Math.min(meia, 460))}
            </div>
          ) : (
            mostraPlatinas && (
              <div>
                {editando && capas.length > 0 && (
                  <p className="mb-3 text-xs text-slate-400">Clique nas capas que vão na frente ({escolhidas.length} de {MAX_PLATINAS}).</p>
                )}
                {blocoPlatinas(largura)}
              </div>
            )
          )}
          {suas && (
            <div>
              <div>
                <p className="mb-2 text-xs text-slate-400">Minhas plataformas</p>
                {editando ? (
                  <div className="flex flex-wrap gap-2">
                    {[...new Set([...PROFILE_PLATFORMS, ...plataformas])].filter((p) => p !== favorita).map((p) => (
                      <button key={p} type="button" aria-pressed={plataformas.includes(p)} onClick={() => setEdicao({ outras: alternar(plataformas.filter((n) => n !== favorita), p) })} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-2 py-1 text-xs font-semibold text-white transition-[filter] hover:brightness-125 ${plataformas.includes(p) ? "bg-[#7C3AED]" : "bg-[#3F3F46]"}`}>
                        <PlatformIcon platform={p} className="h-3.5 w-3.5 shrink-0" />
                        {p}
                      </button>
                    ))}
                  </div>
                ) : (
                  grade(
                    plataformas.map((p) => (
                      <div key={p} className="flex min-w-0 items-center gap-2">
                        <PlatformIcon platform={p} className="h-4 w-4 shrink-0 text-slate-400" />
                        <span className="truncate text-sm text-zinc-100" title={p}>{p}</span>
                      </div>
                    )),
                    Math.min(8, Math.max(1, Math.floor(largura / 135))),
                    "1rem"
                  )
                )}
              </div>
            </div>
          )}
          {cartoes.length > 0 && !dividida && blocoRecordes(largura)}
        </>
      )}
    </section>
  );
}
