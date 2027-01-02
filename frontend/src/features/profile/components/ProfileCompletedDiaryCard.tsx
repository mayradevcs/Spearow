import { useMemo, useState } from "react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { CompletedDiaryModal } from "./CompletedDiaryModal";
import { DiaryListRow } from "./DiaryListRow";
import { SectionTitle } from "./SectionTitle";
import { buildDiaryYearGroups, buildPreviewDiaryGroups, countDiaryRunsThatFit } from "../lib/completedDiary";
import { DIARIO, fileiras } from "../lib/profileLayout";
import { ROUTES } from "../../../app/routes/paths";

const LINHAS_EM_UMA_COLUNA = 5;

export function ProfileCompletedDiaryCard({ shelf, largura, altura, isLoading, onAddCompleted, onOpenCampaignDrawer }: { shelf: ShelfEntryDto[]; largura: number; altura?: number; isLoading?: boolean; onAddCompleted?: () => void; onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void }) {
  const [aberto, setAberto] = useState(false);
  const grupos = useMemo(() => buildDiaryYearGroups(shelf), [shelf]);
  const total = grupos.reduce((soma, g) => soma + g.totalInYear, 0);

  const abrir = total > 0 && (
    <button type="button" onClick={() => setAberto(true)} className="font-hud-mono flex w-full items-center justify-between text-xs text-[#C4B5FD] transition-colors hover:text-[#D8B4FE]">
      <span>Abrir diário completo ({total} {total === 1 ? "zerado" : "zerados"})</span>
      <span aria-hidden="true">→</span>
    </button>
  );
  const convite = (
    <div className="space-y-2">
      <p className="text-sm font-medium text-[#F8FAFC]">{total === 0 ? "Zerou algum jogo?" : "Zerou outros antes?"}</p>
      <p className="text-xs leading-relaxed text-slate-400">Vale também o que você zerou há muito tempo. O diário se monta ano a ano.</p>
      {onAddCompleted && (
        <button type="button" onClick={onAddCompleted} className="font-hud-mono text-xs text-[#C4B5FD] transition-colors hover:text-[#D8B4FE]">
          Registrar um zerado →
        </button>
      )}
    </div>
  );

  const agrupados = (limite: number) =>
    buildPreviewDiaryGroups(grupos, limite).map((grupo) => (
          <div key={grupo.key} data-testid={`diary-year-group-${grupo.key}`} className="contents">
            <div className="font-hud-mono flex h-8 shrink-0 items-center gap-2 border-b border-white/[0.14] text-[0.6875rem] text-slate-400">
              <span className="text-sm font-medium text-[#F8FAFC]">{grupo.label}</span>
              <span>{grupo.totalInYear} {grupo.totalInYear === 1 ? "zerado" : "zerados"}</span>
            </div>
            {grupo.items.map((item) => (
              <DiaryListRow key={`${item.entry.id}-${item.run.id}`} item={item} onSelect={onOpenCampaignDrawer} />
            ))}
          </div>
        ));

  const colunas = Math.max(1, Math.floor(largura / 230));
  let corpo;
  if (isLoading) {
    corpo = <div role="status" aria-label="Carregando diário" className="h-40 animate-pulse rounded-sm bg-white/[0.04]" />;
  } else if (total === 0) {
    corpo = convite;
  } else if (altura) {
    const cabem = countDiaryRunsThatFit(grupos, altura - DIARIO.titulo - DIARIO.rodape, DIARIO.linha, DIARIO.ano);
    corpo = (
      <div data-diario-lista data-testid="diary-preview-list" className="flex min-h-0 flex-1 flex-col justify-between">
        {agrupados(cabem)}
        <div className="pt-4">{abrir}</div>
      </div>
    );
  } else if (colunas === 1) {
    corpo = (
      <div data-diario-lista data-testid="diary-preview-list" className="flex flex-col gap-2">
        {agrupados(LINHAS_EM_UMA_COLUNA)}
        {total <= LINHAS_EM_UMA_COLUNA ? convite : abrir}
        {total <= LINHAS_EM_UMA_COLUNA && abrir}
      </div>
    );
  } else {
    const itens = grupos.flatMap((g) => g.items).slice(0, colunas * 3);
    const celulas = itens.map((item) => (
      <div key={`${item.entry.id}-${item.run.id}`} className="min-w-0">
        <p className="font-hud-mono border-b border-white/[0.14] pb-1.5 text-sm font-medium text-[#F8FAFC]">{item.yearKey === "sem-data" ? "Sem data" : item.yearKey}</p>
        <DiaryListRow item={item} onSelect={onOpenCampaignDrawer} />
      </div>
    ));
    if (total <= 5) celulas.push(<div key="convite" className="min-w-0">{convite}</div>);
    corpo = (
      <div data-diario-lista data-testid="diary-preview-list" className="flex flex-col" style={{ gap: "1rem" }}>
        {fileiras(celulas, colunas).map((fileira, i) => (
          <div key={i} className="grid gap-6" style={{ gridTemplateColumns: `repeat(${fileira.length}, minmax(0, 1fr))` }}>{fileira}</div>
        ))}
        {total > itens.length && abrir}
      </div>
    );
  }

  return (
    <>
      <section data-testid="bento-recent-completed" className="flex min-h-0 flex-col gap-5" style={altura ? { height: altura } : undefined}>
        <SectionTitle titulo="Diário de Campanhas" total={total} para={`${ROUTES.SHELF}?status=zerado`} />
        {corpo}
      </section>
      <CompletedDiaryModal open={aberto} onOpenChange={setAberto} groups={grupos} totalRuns={total} onSelectEntry={(entry) => onOpenCampaignDrawer?.(entry)} />
    </>
  );
}
