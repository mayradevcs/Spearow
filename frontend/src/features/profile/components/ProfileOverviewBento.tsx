import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { EyeOff } from "lucide-react";
import type { AnalyticsDto, ShelfEntryDto } from "../../../shared/api/types";
import { resolveCompletedRuns } from "../../../shared/lib/campaignRuns";
import { countCompletedOnPlatform } from "./ProfileFavoritePlatformTag";
import { buildDiaryYearGroups } from "../lib/completedDiary";
import { useProfileLayout } from "../api/profileLayoutApi";
import { useEdicao } from "../lib/profileEditStore";
import { CANDIDATOS, emparelhar, escolherLado, NOMES, ORDEM, trilhas, VAO, type BlocoId } from "../lib/profileLayout";
import { ProfileCompletedDiaryCard } from "./ProfileCompletedDiaryCard";
import { ProfileHighlightsCard } from "./ProfileHighlightsCard";
import { ProfileTelemetryCard } from "./ProfileTelemetryCard";
import { ProfileWantToPlaySection } from "./ProfileWantToPlaySection";
import "./profileLayout.css";

export interface ProfileOverviewBentoProps {
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  playingCount: number;
  wantToPlayCount: number;
  completedCount: number;
  isShelfLoading?: boolean;
  onAddCompleted?: () => void;
  onStartGame?: (entryId: string) => Promise<void>;
  topShowcaseSlot?: ReactNode;
  asideTopSlot?: ReactNode;
  hasFullArchetype?: boolean;
  favoritePlatform?: string | null;
  ownedPlatforms?: string[] | null;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
}

const LARGURA_SEM_MEDIDA = 360;
const EDITAVEIS: BlocoId[] = ["favoritos", "destaques"];

export function ProfileOverviewBento({
  shelf,
  analytics,
  playingCount,
  wantToPlayCount,
  completedCount,
  isShelfLoading = false,
  onAddCompleted,
  onStartGame,
  topShowcaseSlot,
  asideTopSlot,
  hasFullArchetype = false,
  favoritePlatform,
  ownedPlatforms,
  onOpenCampaignDrawer,
}: ProfileOverviewBentoProps) {
  const { editando } = useEdicao();
  const { layout, save } = useProfileLayout();
  const ocultos = layout.hiddenBlocks;
  const caixa = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(0);
  const [versao, setVersao] = useState(0);
  const [medida, setMedida] = useState<{ chave: string; alturas: Partial<Record<BlocoId, number>> } | null>(null);

  const quero = useMemo(() => shelf.filter((s) => s.status === "quero-jogar"), [shelf]);
  const grupos = useMemo(() => buildDiaryYearGroups(shelf), [shelf]);
  const zerados = grupos.reduce((soma, g) => soma + g.totalInYear, 0);
  const plataformas = useMemo(() => {
    const nomes = [favoritePlatform, ...(ownedPlatforms ?? [])].map((n) => n?.trim()).filter((n): n is string => Boolean(n));
    return [...new Map(nomes.map((n) => [n.toLowerCase(), n])).values()].map((nome) => ({ nome, total: countCompletedOnPlatform(shelf, nome) }));
  }, [favoritePlatform, ownedPlatforms, shelf]);
  const visiveis = ORDEM.filter((id) => !ocultos.includes(id));
  const podeLateral = largura >= 900 && zerados > 2 && !isShelfLoading && visiveis.includes("diario");
  const chave = [largura, visiveis.join(), zerados, quero.length, versao].join("|");
  const medindo = podeLateral && medida?.chave !== chave;
  const { lado, metade, colunas } = trilhas(largura);
  const noAlto = podeLateral && visiveis.includes("arquetipos");
  const lateral = podeLateral && !medindo && medida ? escolherLado(noAlto ? { ...medida.alturas, arquetipos: undefined } : medida.alturas, zerados, grupos.length, noAlto ? medida.alturas.arquetipos : 0) : null;

  const curtos = new Set<BlocoId>();
  if (zerados === 0 || (zerados <= 2 && metade >= 460)) curtos.add("diario");
  if (!shelf.some((e) => resolveCompletedRuns(e).length > 0)) curtos.add("destaques");
  if (quero.length <= 2) curtos.add("quero");
  if (!hasFullArchetype) curtos.add("arquetipos");

  const flexiveis = new Set<BlocoId>(metade >= 480 && quero.length > 0 ? ["arquetipos"] : []);

  const posicao = new Map<BlocoId, { estilo: CSSProperties; largura: number }>();
  if (medindo) {
    CANDIDATOS.filter((id) => visiveis.includes(id)).forEach((id, i) =>
      posicao.set(id, noAlto && id === "arquetipos" ? { estilo: { gridColumn: "5 / 6", gridRow: i + 1 }, largura: largura - lado - 48 } : { estilo: { gridColumn: "1 / 4", gridRow: i + 1 }, largura: lado })
    );
  } else {
    let linha = 1;
    if (lateral) {
      for (const id of lateral.ids) posicao.set(id, { estilo: { gridColumn: "1 / 4", gridRow: linha++ }, largura: lado });
      for (const id of noAlto ? (["arquetipos", "diario"] as const) : (["diario"] as const)) posicao.set(id, { estilo: {}, largura: largura - lado - 48 });
    }
    const resto = visiveis.filter((id) => !posicao.has(id));
    const fileirasDeBlocos = largura >= 700 ? emparelhar(resto, curtos, flexiveis) : resto.map((id) => [id]);
    const posArq = fileirasDeBlocos.findIndex((p) => p.length === 1 && p[0] === "arquetipos");
    if (!lateral && posArq > 1) fileirasDeBlocos.splice(1, 0, ...fileirasDeBlocos.splice(posArq, 1));
    for (const par of fileirasDeBlocos) {
      par.forEach((id, i) => posicao.set(id, { estilo: { gridColumn: par.length === 1 ? "1 / -1" : i === 0 ? "1 / 2" : "3 / -1", gridRow: linha }, largura: par.length === 1 ? largura : metade }));
      linha++;
    }
  }

  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setLargura(Math.floor(el.clientWidth) || LARGURA_SEM_MEDIDA);
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  const alturasNaTela = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const blocos = [...(caixa.current?.querySelectorAll<HTMLElement>("[data-bloco]") ?? [])];
    if (medindo) {
      setMedida({ chave, alturas: Object.fromEntries(blocos.map((b) => [b.dataset.bloco!, b.firstElementChild!.getBoundingClientRect().height])) });
      return;
    }
    alturasNaTela.current = new Map(blocos.map((b) => [b.dataset.bloco!, b.offsetHeight]));
    const observador = new ResizeObserver(() => {
      if (blocos.some((b) => b.isConnected && Math.abs(b.offsetHeight - (alturasNaTela.current.get(b.dataset.bloco!) ?? 0)) > 2)) setVersao((v) => v + 1);
    });
    blocos.forEach((b) => observador.observe(b));
    return () => observador.disconnect();
  });

  const conteudo = (id: BlocoId, espaco: number): ReactNode => {
    switch (id) {
      case "favoritos":
        return <div data-favoritos={espaco >= 600 ? "deitados" : "em-pe"}>{topShowcaseSlot}</div>;
      case "destaques":
        return <ProfileHighlightsCard shelf={shelf} largura={espaco} medindo={medindo} plataformas={plataformas} isLoading={isShelfLoading} onOpenCampaignDrawer={onOpenCampaignDrawer} />;
      case "diario":
        return <ProfileCompletedDiaryCard shelf={shelf} largura={espaco} altura={lateral?.altura} isLoading={isShelfLoading} onAddCompleted={onAddCompleted} onOpenCampaignDrawer={onOpenCampaignDrawer} />;
      case "arquetipos":
        return <div data-arquetipos={!hasFullArchetype || espaco < 440 ? "em-pe" : espaco >= 700 ? "deitado" : "meio"}>{asideTopSlot}</div>;
      case "quero":
        return <ProfileWantToPlaySection lista={quero} largura={espaco} isLoading={isShelfLoading} onStartGame={onStartGame} onOpenCampaignDrawer={onOpenCampaignDrawer} />;
      case "telemetria":
        return <ProfileTelemetryCard largura={espaco} shelf={shelf} analytics={analytics} playingCount={playingCount} wantToPlayCount={wantToPlayCount} completedCount={completedCount} isShelfLoading={isShelfLoading} />;
    }
  };

  const naLateral: BlocoId[] = lateral ? (noAlto ? ["arquetipos", "diario"] : ["diario"]) : [];
  const bloco = (id: BlocoId) => {
    const lugar = posicao.get(id);
    if (!lugar) return null;
    return (
      <div key={id} data-bloco={id} data-editavel={editando || undefined} style={lugar.estilo}>
        <div data-automatico={(editando && !EDITAVEIS.includes(id)) || undefined}>{conteudo(id, lugar.largura)}</div>
        {editando && (
          <button type="button" onClick={() => save({ hiddenBlocks: [...ocultos, id] })} className="absolute z-10 inline-flex cursor-pointer items-center gap-1.5 px-2 py-1 text-xs font-semibold text-white" style={{ top: "-1.4rem", right: "-0.65rem", background: "#7C3AED" }}>
            <EyeOff className="h-3.5 w-3.5" />
            Ocultar {NOMES[id]}
          </button>
        )}
      </div>
    );
  };

  return (
    <div data-testid="bento-shelf-highlights" ref={caixa}>
      {largura > 0 && (
        <div className="grid items-start" style={{ gridTemplateColumns: largura >= 700 ? colunas : "minmax(0, 1fr)", rowGap: editando && !medindo ? VAO + 24 : VAO }}>
          {ORDEM.filter((id) => !naLateral.includes(id)).map(bloco)}
          {naLateral.length > 0 && (
            <div data-lateral style={{ gridColumn: "5 / 6", gridRow: `1 / ${lateral!.ids.length + 1}`, alignSelf: "stretch", position: "relative" }}>
              <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", gap: editando ? VAO + 24 : VAO }}>{naLateral.map(bloco)}</div>
            </div>
          )}
          {visiveis.length === 0 && <p className="text-sm text-slate-400" style={{ gridColumn: "1 / -1" }}>Tudo escondido por aqui. Clique no lápis e escolha o que mostrar.</p>}
        </div>
      )}
    </div>
  );
}
